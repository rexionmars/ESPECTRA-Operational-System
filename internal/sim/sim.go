// Package sim simula a estação de inspeção: trilho, manipulador 6 eixos,
// cabeçote VIS/NIR/MSI, fusão de atributos, classificação ordinal e emissão
// de certificado. Substitui hardware e modelo reais enquanto não existem;
// a interface pública (Snapshot, Carcass, eventos) é a que o sistema real
// deverá manter.
package sim

import (
	"context"
	"fmt"
	"math"
	"math/rand"
	"sort"
	"sync"
	"time"

	"carcass/internal/cert"
	"carcass/internal/domain"
)

const (
	transportMs = 1500
	queueLen    = 6
	historyCap  = 400
	logCap      = 300
	tickEvery   = 50 * time.Millisecond
	emitEvery   = 100 * time.Millisecond
)

type Simulator struct {
	mu      sync.Mutex
	rng     *rand.Rand
	signer  *cert.Signer
	emit    func(event string, data any)
	profile domain.SpeciesProfile
	model   domain.ModelInfo
	station domain.Station

	running bool
	speed   float64
	clock   int64 // relógio simulado, Unix ms
	counter int

	phase        string
	phaseElapsed float64
	current      *domain.Carcass
	stageIdx     int
	queue        []*domain.Carcass
	history      []*domain.Carcass
	byID         map[string]*domain.Carcass
	latent       map[string]float64
	logs         []domain.LogEntry

	robot    domain.RobotState
	moveFrom [6]float64
}

func New(signer *cert.Signer, emit func(string, any)) *Simulator {
	s := &Simulator{
		rng:     rand.New(rand.NewSource(time.Now().UnixNano())),
		signer:  signer,
		emit:    emit,
		profile: profiles[domain.Ovino],
		model:   models[2],
		running: true,
		speed:   1,
		clock:   time.Now().UnixMilli(),
		byID:    map[string]*domain.Carcass{},
		latent:  map[string]float64{},
		counter: 100 + rand.Intn(40),
	}
	s.station = domain.Station{
		Name: "Estação 01", Line: "Linha de abate A", Shift: "Turno 02",
		Origin: "UFPI · PAVIC · Estação 01", KeyID: signer.KeyID,
	}
	_, s.robot.Joints = overviewPose()
	s.robot.TCP, _ = overviewPose()
	s.robot.TargetPose = -1
	s.seedHistory(36)
	s.fillQueue()
	s.beginTransport()
	return s
}

// ---------- ciclo principal ----------

func (s *Simulator) Run(ctx context.Context) {
	t := time.NewTicker(tickEvery)
	defer t.Stop()
	last := time.Now()
	var sinceEmit time.Duration
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-t.C:
			dt := now.Sub(last)
			last = now
			sinceEmit += dt
			s.mu.Lock()
			if s.running {
				d := float64(dt.Milliseconds()) * s.speed
				s.clock += int64(d)
				s.step(d)
			}
			var snap *domain.Snapshot
			if sinceEmit >= emitEvery {
				sinceEmit = 0
				v := s.snapshotLocked()
				snap = &v
			}
			s.mu.Unlock()
			if snap != nil {
				s.emit("sim:tick", snap)
			}
		}
	}
}

func (s *Simulator) step(d float64) {
	for d > 0 {
		switch s.phase {
		case "transport":
			left := transportMs - s.phaseElapsed
			adv := math.Min(d, left)
			s.phaseElapsed += adv
			d -= adv
			s.robot.Joints = lerpJoints(s.moveFrom, overviewJoints(), s.phaseElapsed/transportMs)
			if s.phaseElapsed >= transportMs {
				s.beginInspection()
			}
		case "inspect":
			d = s.stepStage(d)
		default:
			return
		}
	}
}

func overviewJoints() [6]float64 { _, j := overviewPose(); return j }

func (s *Simulator) beginTransport() {
	s.phase = "transport"
	s.phaseElapsed = 0
	s.moveFrom = s.robot.Joints
	s.robot.Moving = true
	s.robot.TargetPose = -1
	s.robot.TCP, _ = overviewPose()
}

func (s *Simulator) beginInspection() {
	c := s.queue[0]
	s.queue = s.queue[1:]
	s.fillQueue()
	c.Status = "inspecting"
	c.EnteredAt = s.clock
	s.current = c
	s.stageIdx = 0
	s.phase = "inspect"
	s.robot.Moving = false
	s.log("INFO", "Trilho", fmt.Sprintf("Carcaça %s posicionada na estação (%.1f kg)", c.ID, c.HotWeightKg), c.ID)
}

// stepStage avança a etapa corrente e devolve o tempo que sobrou.
func (s *Simulator) stepStage(d float64) float64 {
	c := s.current
	if s.stageIdx >= len(c.Stages) {
		s.finish(c)
		return d
	}
	st := &c.Stages[s.stageIdx]
	if st.Status == "pending" {
		st.Status = "running"
		s.onStageStart(c, st)
	}
	left := float64(st.ActualMs - st.ElapsedMs)
	adv := math.Min(d, math.Max(left, 0))
	st.ElapsedMs += int(math.Round(adv))
	if st.ID == "acquire" {
		s.updateAcquire(c, st)
	}
	if st.ElapsedMs >= st.ActualMs {
		st.ElapsedMs = st.ActualMs
		st.Status = "done"
		s.onStageDone(c, st)
		s.stageIdx++
	}
	return d - adv
}

func (s *Simulator) onStageStart(c *domain.Carcass, st *domain.Stage) {
	switch st.ID {
	case "global":
		s.log("ACAO", "Cabeçote", "Captura VIS global — segmentação e detecção de regiões", c.ID)
	case "transfer":
		s.log("INFO", "CSI-2", fmt.Sprintf("Transferindo %d quadros VIS/NIR/MSI", len(c.Poses)*8), c.ID)
	case "fusion":
		s.log("IA", "Fusão", "Calibração radiométrica (flat-field) e extração CIELAB · NDI · GLCM · MSI", c.ID)
	case "inference":
		s.log("IA", s.model.Name, "Classificação ordinal em execução", c.ID)
	}
}

func (s *Simulator) onStageDone(c *domain.Carcass, st *domain.Stage) {
	switch st.ID {
	case "global":
		s.log("IA", "Segmentação", fmt.Sprintf("Contorno detectado, comprimento estimado %d mm", c.LengthMM), c.ID)
	case "plan":
		s.log("INFO", "Planejador", "Sequência ótima pré-calculada carregada (5! = 120 permutações avaliadas offline)", c.ID)
	case "acquire":
		s.robot.Moving = false
	case "inference":
		c.Result = classify(s.rng, c.Regions, s.model, scorer(c))
		r := c.Result
		s.log("IA", s.model.Name, fmt.Sprintf("Classe %d · %s · confiança %.0f%% · x ∈ R^%d", r.Class, r.ClassLabel, r.Confidence*100, r.FeatureDim), c.ID)
		if r.Confidence < 0.55 {
			c.Flags = append(c.Flags, "Baixa confiança · revisão humana")
			s.log("ALERTA", "QC", fmt.Sprintf("Confiança %.0f%% abaixo do limiar de 55%%", r.Confidence*100), c.ID)
		}
	case "certificate":
		c.Certificate = s.signer.Issue(c, s.clock)
		s.log("QC", "Certificado", fmt.Sprintf("%s emitido · assinatura Ed25519 %s…", c.Certificate.ID, c.Certificate.Signature[:12]), c.ID)
	}
}

func (s *Simulator) updateAcquire(c *domain.Carcass, st *domain.Stage) {
	e := st.ElapsedMs
	acc := 0
	for i := range c.Poses {
		p := &c.Poses[i]
		mEnd := acc + p.MoveMs
		cEnd := mEnd + p.CaptureMs
		switch {
		case e < acc:
			p.Status = "pending"
		case e < mEnd:
			if p.Status != "moving" {
				p.Status = "moving"
				s.moveFrom = s.robot.Joints
				s.robot.TargetPose = i
				s.robot.TCP = p.TCP
			}
			s.robot.Moving = true
			s.robot.Joints = lerpJoints(s.moveFrom, p.Joints, float64(e-acc)/float64(p.MoveMs))
			c.CurrentPose = i
		case e < cEnd:
			if p.Status != "capturing" {
				p.Status = "capturing"
				s.robot.Moving = false
				s.robot.Joints = p.Joints
				s.robot.CaptureSeq++
			}
		default:
			if p.Status != "done" {
				if p.Status == "pending" || p.Status == "moving" {
					s.robot.CaptureSeq++
				}
				p.Status = "done"
				s.robot.Joints = p.Joints
				def := geometry.Regions[i]
				reg := s.region(c, i)
				c.Regions = append(c.Regions, reg)
				msg := fmt.Sprintf("P%d %s capturada · VIS+NIR+MSI %d ms · cobertura %.0f%%", i+1, def.Label, p.CaptureMs, reg.FatCoverage*100)
				s.log("ACAO", "Cabeçote", msg, c.ID)
				for _, b := range reg.Spectrum {
					if b.Saturated {
						s.log("ALERTA", "MSI", fmt.Sprintf("Saturação em %d nm na P%d — reduzir exposição/corrente do LED", b.Wavelength, i+1), c.ID)
						addFlag(c, fmt.Sprintf("Saturação %d nm", b.Wavelength))
					}
				}
			}
		}
		acc = cEnd
	}
}

func addFlag(c *domain.Carcass, f string) {
	for _, x := range c.Flags {
		if x == f {
			return
		}
	}
	c.Flags = append(c.Flags, f)
}

func (s *Simulator) finish(c *domain.Carcass) {
	c.FinishedAt = s.clock
	c.CycleMs = 0
	for _, st := range c.Stages {
		c.CycleMs += st.ActualMs
	}
	c.Status = "classified"
	if c.Result != nil && c.Result.Confidence < 0.55 {
		c.Status = "review"
	}
	limit := int(s.profile.CycleLimitS * 1000)
	if c.CycleMs > limit {
		addFlag(c, "Ciclo acima do limite da espécie")
		s.log("ALERTA", "Ciclo", fmt.Sprintf("Ciclo de %.1f s excede o limite de %.0f s", float64(c.CycleMs)/1000, s.profile.CycleLimitS), c.ID)
	}
	s.pushHistory(c)
	s.current = nil
	s.beginTransport()
}

// ---------- geração de carcaças ----------

func (s *Simulator) newCarcass() *domain.Carcass {
	s.counter++
	p := s.profile
	day := time.UnixMilli(s.clock).Format("060102")
	id := fmt.Sprintf("%s-%s-%04d", p.Prefix, day, s.counter)
	c := &domain.Carcass{
		ID:          id,
		Tag:         fmt.Sprintf("ETQ %03d", 1+s.rng.Intn(999)),
		Lot:         fmt.Sprintf("L-%s-%c", time.UnixMilli(s.clock).Format("0102"), 'A'+rune(s.counter/40%3)),
		Species:     p.Species,
		Origin:      s.station.Origin,
		HotWeightKg: round(p.WeightKg[0]+s.rng.Float64()*(p.WeightKg[1]-p.WeightKg[0]), 1),
		LengthMM:    p.LengthMM[0] + s.rng.Intn(p.LengthMM[1]-p.LengthMM[0]),
		Status:      "queued",
		Seed:        s.rng.Intn(1 << 20),
		Flags:       []string{},
	}
	s.latent[id] = latentScore(s.rng, p.Species)
	// Bovinos seguem com a figura esquemática: o acervo só tem ovinos.
	if p.Species != domain.Bovino && len(images) > 0 {
		c.Image = s.pickImage()
	}
	s.planStages(c)
	return c
}

// pickImage sorteia uma foto do acervo evitando repetir as mais recentes.
func (s *Simulator) pickImage() string {
	recent := map[string]bool{}
	for _, q := range s.queue {
		recent[q.Image] = true
	}
	if s.current != nil {
		recent[s.current.Image] = true
	}
	for i := len(s.history) - 1; i >= 0 && i >= len(s.history)-6; i-- {
		recent[s.history[i].Image] = true
	}
	for tries := 0; tries < 20; tries++ {
		id := images[s.rng.Intn(len(images))].ID
		if !recent[id] {
			return id
		}
	}
	return images[s.rng.Intn(len(images))].ID
}

// region produz os atributos da pose i: com foto, a cobertura vem da máscara
// da própria imagem; sem foto, do escore latente simulado.
func (s *Simulator) region(c *domain.Carcass, i int) domain.RegionFeatures {
	def := geometry.Regions[i]
	if im := imageByID(c.Image); im != nil && i < len(im.Regions) {
		return synthRegion(s.rng, i, def, im.Regions[i].Coverage, 0.008, c.Seed*10+i)
	}
	return synthRegion(s.rng, i, def, coverageFromScore(s.latent[c.ID])+def.FatBias, 0.04, c.Seed*10+i)
}

func scorer(c *domain.Carcass) func(float64) float64 {
	if c.Image != "" {
		return rankScore
	}
	return scoreFromCoverage
}

func jitter(rng *rand.Rand, base, sd float64) int {
	return int(math.Max(base*0.5, base+rng.NormFloat64()*sd))
}

func (s *Simulator) planStages(c *domain.Carcass) {
	c.Poses = make([]domain.Pose, len(geometry.Regions))
	c.Flags = []string{}
	acquire := 0
	for i, r := range geometry.Regions {
		lateral := []float64{-40, 30, 0, 45, -35}[i]
		tcp, j := poseFor(r.Frac, geometry.WorkDist, lateral)
		move := jitter(s.rng, 1500*s.profile.MoveScale, 110)
		if s.rng.Float64() < 0.04 {
			move += 1200 + s.rng.Intn(1000)
			c.Flags = append(c.Flags, fmt.Sprintf("Estabilização prolongada na P%d", i+1))
		}
		capt := jitter(s.rng, 85, 4)
		c.Poses[i] = domain.Pose{Index: i, Region: r.ID, Label: r.Label, TCP: tcp, Joints: j, MoveMs: move, CaptureMs: capt, Status: "pending"}
		acquire += move + capt
	}
	c.Stages = []domain.Stage{
		{ID: "global", Label: "Aquisição global (VIS)", BudgetMs: 500, ActualMs: jitter(s.rng, 480, 40)},
		{ID: "plan", Label: "Planejamento de poses", BudgetMs: 0, ActualMs: jitter(s.rng, 12, 3)},
		{ID: "acquire", Label: "Aquisição multi-vista", BudgetMs: 7900, ActualMs: acquire},
		{ID: "transfer", Label: "Transferência CSI-2", BudgetMs: 1000, ActualMs: jitter(s.rng, 950, 80)},
		{ID: "fusion", Label: "Calibração e fusão", BudgetMs: 800, ActualMs: jitter(s.rng, 760, 60)},
		{ID: "inference", Label: "Classificação ordinal", BudgetMs: 1200, ActualMs: jitter(s.rng, float64(s.model.InferenceMs), float64(s.model.InferenceMs)*0.08)},
		{ID: "certificate", Label: "Certificado digital", BudgetMs: 100, ActualMs: jitter(s.rng, 60, 8)},
	}
	for i := range c.Stages {
		c.Stages[i].Status = "pending"
	}
}

func (s *Simulator) fillQueue() {
	for len(s.queue) < queueLen {
		s.queue = append(s.queue, s.newCarcass())
	}
}

// seedHistory produz um histórico inicial do turno para que as telas não
// comecem vazias. Tudo é gerado pelo mesmo caminho do ciclo ao vivo.
func (s *Simulator) seedHistory(n int) {
	start := s.clock
	s.clock -= int64(n) * 13500
	for i := 0; i < n; i++ {
		c := s.newCarcass()
		c.EnteredAt = s.clock
		for k := range c.Poses {
			c.Poses[k].Status = "done"
			c.Regions = append(c.Regions, s.region(c, k))
		}
		for k := range c.Stages {
			c.Stages[k].Status = "done"
			c.Stages[k].ElapsedMs = c.Stages[k].ActualMs
			s.clock += int64(c.Stages[k].ActualMs)
		}
		c.Result = classify(s.rng, c.Regions, s.model, scorer(c))
		if c.Result.Confidence < 0.55 {
			c.Flags = append(c.Flags, "Baixa confiança · revisão humana")
		}
		c.Certificate = s.signer.Issue(c, s.clock)
		c.CurrentPose = len(c.Poses) - 1
		s.finishSilently(c)
		s.clock += transportMs
	}
	s.clock = start
	s.log("INFO", "Sistema", fmt.Sprintf("Estação iniciada · chave de assinatura %s · %d registros do turno carregados", s.signer.KeyID, n), "")
}

func (s *Simulator) finishSilently(c *domain.Carcass) {
	c.FinishedAt = s.clock
	for _, st := range c.Stages {
		c.CycleMs += st.ActualMs
	}
	c.Status = "classified"
	if c.Result.Confidence < 0.55 {
		c.Status = "review"
	}
	s.pushHistory(c)
}

func (s *Simulator) pushHistory(c *domain.Carcass) {
	s.history = append(s.history, c)
	s.byID[c.ID] = c
	if len(s.history) > historyCap {
		old := s.history[0]
		delete(s.byID, old.ID)
		delete(s.latent, old.ID)
		s.history = s.history[1:]
	}
}

func (s *Simulator) log(level, source, msg, ref string) {
	e := domain.LogEntry{TS: s.clock, Level: level, Source: source, Message: msg, Ref: ref}
	s.logs = append(s.logs, e)
	if len(s.logs) > logCap {
		s.logs = s.logs[len(s.logs)-logCap:]
	}
	if s.emit != nil {
		go s.emit("sim:log", e)
	}
}

// ---------- leitura ----------

func summary(c *domain.Carcass) domain.CarcassSummary {
	out := domain.CarcassSummary{
		ID: c.ID, Tag: c.Tag, Lot: c.Lot, Species: c.Species, HotWeightKg: c.HotWeightKg,
		Status: c.Status, CycleMs: c.CycleMs, EnteredAt: c.EnteredAt, FinishedAt: c.FinishedAt,
		Flags: append([]string{}, c.Flags...), Seed: c.Seed, Image: c.Image,
	}
	if c.Result != nil {
		out.Class = c.Result.Class
		out.Confidence = c.Result.Confidence
	}
	return out
}

func clone(c *domain.Carcass) *domain.Carcass {
	if c == nil {
		return nil
	}
	out := *c
	out.Stages = append([]domain.Stage{}, c.Stages...)
	out.Poses = append([]domain.Pose{}, c.Poses...)
	out.Regions = append([]domain.RegionFeatures{}, c.Regions...)
	out.Flags = append([]string{}, c.Flags...)
	if c.Result != nil {
		r := *c.Result
		out.Result = &r
	}
	if c.Certificate != nil {
		k := *c.Certificate
		out.Certificate = &k
	}
	return &out
}

func percentile(sorted []int, p float64) int {
	if len(sorted) == 0 {
		return 0
	}
	i := int(math.Ceil(p*float64(len(sorted)))) - 1
	return sorted[int(clamp(float64(i), 0, float64(len(sorted)-1)))]
}

func (s *Simulator) kpis() domain.KPIs {
	var k domain.KPIs
	var cycles []int
	var conf float64
	limit := int(s.profile.CycleLimitS * 1000)
	for _, c := range s.history {
		k.Classified++
		if c.Status == "review" {
			k.Review++
		}
		if c.Result != nil {
			k.ClassCounts[c.Result.Class-1]++
			conf += c.Result.Confidence
		}
		if c.CycleMs > limit {
			k.OverLimit++
		}
		cycles = append(cycles, c.CycleMs)
	}
	if k.Classified > 0 {
		k.MeanConfidence = conf / float64(k.Classified)
	}
	recent := cycles
	if len(recent) > 100 {
		recent = recent[len(recent)-100:]
	}
	sorted := append([]int{}, recent...)
	sort.Ints(sorted)
	k.CycleP50Ms = percentile(sorted, 0.5)
	k.CycleP95Ms = percentile(sorted, 0.95)
	if n := len(s.history); n >= 2 {
		w := s.history[max(0, n-20):]
		span := w[len(w)-1].FinishedAt - w[0].FinishedAt
		if span > 0 {
			k.ThroughputHr = float64(len(w)-1) * 3600000 / float64(span)
		}
	}
	return k
}

func (s *Simulator) snapshotLocked() domain.Snapshot {
	st := s.station
	st.Profile = s.profile
	st.Model = s.model.Name
	st.TaktS = 3600 / float64(s.profile.LineRateHr)
	k := s.kpis()
	if k.CycleP50Ms > 0 {
		st.CapacityHr = 3600000 / float64(k.CycleP50Ms+transportMs)
	}
	for _, b := range budget {
		st.BudgetMs += b.Ms
	}

	snap := domain.Snapshot{
		Now: s.clock, Running: s.running, Speed: s.speed, Phase: s.phase,
		Station: st, Current: clone(s.current), Robot: s.robot, KPIs: k,
	}
	if s.phase == "transport" {
		snap.RailPhase = s.phaseElapsed / transportMs
	}
	if s.current != nil {
		for _, x := range s.current.Stages {
			snap.CycleMs += x.ElapsedMs
		}
	}
	for _, c := range s.queue {
		snap.Queue = append(snap.Queue, summary(c))
	}
	for i := len(s.history) - 1; i >= 0 && len(snap.Recent) < 12; i-- {
		snap.Recent = append(snap.Recent, summary(s.history[i]))
	}
	return snap
}

func (s *Simulator) Snapshot() domain.Snapshot {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.snapshotLocked()
}

func (s *Simulator) Carcass(id string) *domain.Carcass {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.current != nil && s.current.ID == id {
		return clone(s.current)
	}
	return clone(s.byID[id])
}

func (s *Simulator) History() []domain.CarcassSummary {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]domain.CarcassSummary, 0, len(s.history))
	for i := len(s.history) - 1; i >= 0; i-- {
		out = append(out, summary(s.history[i]))
	}
	return out
}

func (s *Simulator) Logs() []domain.LogEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	return append([]domain.LogEntry{}, s.logs...)
}

func (s *Simulator) Verify(c domain.Certificate) domain.VerifyResult {
	return s.signer.Verify(c)
}

// ---------- controle ----------

func (s *Simulator) SetRunning(v bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.running != v {
		s.running = v
		msg := "Operação retomada"
		if !v {
			msg = "Operação pausada pelo operador"
		}
		s.log("ACAO", "Operador", msg, "")
	}
}

func (s *Simulator) SetSpeed(v float64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.speed = clamp(v, 0.25, 8)
}

// SetSpecies troca o perfil da linha. A fila é refeita; a carcaça em
// inspeção termina com o perfil antigo.
func (s *Simulator) SetSpecies(sp string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := profiles[domain.Species(sp)]
	if !ok || p.Species == s.profile.Species {
		return
	}
	s.profile = p
	s.queue = nil
	s.fillQueue()
	s.log("ACAO", "Operador", fmt.Sprintf("Linha reconfigurada para %s · %d cab/h · limite %.0f s", p.Label, p.LineRateHr, p.CycleLimitS), "")
}

func (s *Simulator) SetModel(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, m := range models {
		if m.ID == id && m.ID != s.model.ID {
			s.model = m
			for _, c := range s.queue {
				s.planStages(c)
			}
			s.log("ACAO", "Operador", "Modelo ativo: "+m.Name, "")
		}
	}
}

func (s *Simulator) ActiveModel() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.model.ID
}

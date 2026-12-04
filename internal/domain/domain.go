// Package domain define os tipos compartilhados entre o simulador, o
// certificador e a interface. Timestamps são Unix em milissegundos para que
// o binding TypeScript gerado pelo Wails trabalhe com number.
package domain

type Species string

const (
	Ovino   Species = "ovino"
	Caprino Species = "caprino"
	Bovino  Species = "bovino"
)

// SpeciesProfile descreve as restrições de linha por espécie
// (objetivo do projeto: < 30 s p95 para ovinos a 600 cab/h; < 12 s para bovinos a 300 cab/h).
type SpeciesProfile struct {
	Species     Species    `json:"species"`
	Label       string     `json:"label"`
	Prefix      string     `json:"prefix"`
	LineRateHr  int        `json:"lineRateHr"`
	CycleLimitS float64    `json:"cycleLimitS"`
	LengthMM    [2]int     `json:"lengthMm"`
	WeightKg    [2]float64 `json:"weightKg"`
	MoveScale   float64    `json:"moveScale"`
}

// Escala ordinal de acabamento (adaptada da IN nº 9/2004, MAPA).
var ClassLabels = [5]string{"Magra", "Escassa", "Mediana", "Uniforme", "Excessiva"}

var ClassDescriptions = [5]string{
	"Gordura ausente ou traços",
	"Gordura escassa, músculo visível em grande parte",
	"Cobertura parcial, músculo parcialmente visível",
	"Cobertura uniforme sobre a superfície",
	"Cobertura espessa e excedente",
}

type Stage struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	BudgetMs int    `json:"budgetMs"`
	ActualMs int    `json:"actualMs"`
	// ElapsedMs acompanha o progresso enquanto a etapa está em execução.
	ElapsedMs int    `json:"elapsedMs"`
	Status    string `json:"status"` // pending | running | done
}

type Pose struct {
	Index     int        `json:"index"`
	Region    string     `json:"region"`
	Label     string     `json:"label"`
	TCP       [6]float64 `json:"tcp"`    // x, y, z (mm), roll, pitch, yaw (graus)
	Joints    [6]float64 `json:"joints"` // J1..J6 (graus)
	MoveMs    int        `json:"moveMs"`
	CaptureMs int        `json:"captureMs"`
	Status    string     `json:"status"` // pending | moving | capturing | done
}

type BandReading struct {
	Band        string  `json:"band"`
	Wavelength  int     `json:"wavelength"`
	Reflectance float64 `json:"reflectance"`
	Saturated   bool    `json:"saturated"`
}

type GLCM struct {
	Contrast    float64 `json:"contrast"`
	Homogeneity float64 `json:"homogeneity"`
	Energy      float64 `json:"energy"`
	Correlation float64 `json:"correlation"`
}

// RegionFeatures é o bloco de atributos extraído de uma pose:
// cromático (CIELAB), espectral (NDI + assinatura MSI) e textural (GLCM).
type RegionFeatures struct {
	Pose        int           `json:"pose"`
	Region      string        `json:"region"`
	FatCoverage float64       `json:"fatCoverage"`
	Lab         [3]float64    `json:"lab"`
	NDI         float64       `json:"ndi"`
	GLCM        GLCM          `json:"glcm"`
	Spectrum    []BandReading `json:"spectrum"`
	Seed        int           `json:"seed"`
}

type Classification struct {
	Class         int        `json:"class"`
	ClassLabel    string     `json:"classLabel"`
	Probabilities [5]float64 `json:"probabilities"`
	Confidence    float64    `json:"confidence"`
	Expected      float64    `json:"expected"`
	Model         string     `json:"model"`
	FeatureDim    int        `json:"featureDim"`
}

type Certificate struct {
	ID            string  `json:"id"`
	CarcassID     string  `json:"carcassId"`
	Species       Species `json:"species"`
	Class         int     `json:"class"`
	ClassLabel    string  `json:"classLabel"`
	Score         float64 `json:"score"`
	Timestamp     int64   `json:"timestamp"`
	Origin        string  `json:"origin"`
	Model         string  `json:"model"`
	Simulated     bool    `json:"simulated"`
	PayloadSHA256 string  `json:"payloadSha256"`
	Signature     string  `json:"signature"`
	PublicKey     string  `json:"publicKey"`
	KeyID         string  `json:"keyId"`
}

type VerifyResult struct {
	Valid          bool   `json:"valid"`
	HashMatch      bool   `json:"hashMatch"`
	SignatureValid bool   `json:"signatureValid"`
	Recomputed     string `json:"recomputed"`
	Detail         string `json:"detail"`
}

type Carcass struct {
	ID          string           `json:"id"`
	Tag         string           `json:"tag"`
	Lot         string           `json:"lot"`
	Species     Species          `json:"species"`
	Origin      string           `json:"origin"`
	HotWeightKg float64          `json:"hotWeightKg"`
	LengthMM    int              `json:"lengthMm"`
	EnteredAt   int64            `json:"enteredAt"`
	FinishedAt  int64            `json:"finishedAt"`
	Status      string           `json:"status"` // queued | inspecting | classified | review
	Stages      []Stage          `json:"stages"`
	Poses       []Pose           `json:"poses"`
	CurrentPose int              `json:"currentPose"`
	Regions     []RegionFeatures `json:"regions"`
	Result      *Classification  `json:"result"`
	CycleMs     int              `json:"cycleMs"`
	Certificate *Certificate     `json:"certificate"`
	Flags       []string         `json:"flags"`
	Seed        int              `json:"seed"`
	Image       string           `json:"image"` // foto do acervo (vazia = figura esquemática)
}

type CarcassSummary struct {
	ID          string   `json:"id"`
	Tag         string   `json:"tag"`
	Lot         string   `json:"lot"`
	Species     Species  `json:"species"`
	HotWeightKg float64  `json:"hotWeightKg"`
	Status      string   `json:"status"`
	Class       int      `json:"class"`
	Confidence  float64  `json:"confidence"`
	CycleMs     int      `json:"cycleMs"`
	EnteredAt   int64    `json:"enteredAt"`
	FinishedAt  int64    `json:"finishedAt"`
	Flags       []string `json:"flags"`
	Seed        int      `json:"seed"`
	Image       string   `json:"image"`
}

type LEDState struct {
	Band       string `json:"band"`
	Wavelength int    `json:"wavelength"`
	Function   string `json:"function"`
}

type RobotState struct {
	Joints     [6]float64 `json:"joints"`
	TCP        [6]float64 `json:"tcp"`
	Moving     bool       `json:"moving"`
	TargetPose int        `json:"targetPose"` // -1 = visão global
	CaptureSeq int        `json:"captureSeq"`
}

type Station struct {
	Name       string         `json:"name"`
	Line       string         `json:"line"`
	Shift      string         `json:"shift"`
	Origin     string         `json:"origin"`
	Profile    SpeciesProfile `json:"profile"`
	TaktS      float64        `json:"taktS"`
	CapacityHr float64        `json:"capacityHr"`
	Model      string         `json:"model"`
	KeyID      string         `json:"keyId"`
	BudgetMs   int            `json:"budgetMs"`
}

type KPIs struct {
	Classified     int     `json:"classified"`
	Review         int     `json:"review"`
	ThroughputHr   float64 `json:"throughputHr"`
	CycleP50Ms     int     `json:"cycleP50Ms"`
	CycleP95Ms     int     `json:"cycleP95Ms"`
	ClassCounts    [5]int  `json:"classCounts"`
	MeanConfidence float64 `json:"meanConfidence"`
	OverLimit      int     `json:"overLimit"`
}

type Snapshot struct {
	Now       int64            `json:"now"`
	Running   bool             `json:"running"`
	Speed     float64          `json:"speed"`
	Phase     string           `json:"phase"` // transport | inspect
	RailPhase float64          `json:"railPhase"`
	CycleMs   int              `json:"cycleMs"`
	Station   Station          `json:"station"`
	Current   *Carcass         `json:"current"`
	Queue     []CarcassSummary `json:"queue"`
	Recent    []CarcassSummary `json:"recent"`
	Robot     RobotState       `json:"robot"`
	KPIs      KPIs             `json:"kpis"`
}

type LogEntry struct {
	TS      int64  `json:"ts"`
	Level   string `json:"level"` // INFO | ACAO | IA | QC | ALERTA
	Source  string `json:"source"`
	Message string `json:"message"`
	Ref     string `json:"ref"`
}

type ModelInfo struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Family      string `json:"family"`
	InferenceMs int    `json:"inferenceMs"`
	Status      string `json:"status"`
	Note        string `json:"note"`
}

type BudgetItem struct {
	Label   string `json:"label"`
	Ms      int    `json:"ms"`
	Comment string `json:"comment"`
}

type RegionDef struct {
	ID      string  `json:"id"`
	Label   string  `json:"label"`
	Frac    float64 `json:"frac"`    // posição ao longo da carcaça, 0 = gancho
	FatBias float64 `json:"fatBias"` // desvio regional de cobertura de gordura
}

// Geometry é a geometria de referência da estação, em mm, no plano lateral.
// A UI desenha a cena a partir destes mesmos números.
type Geometry struct {
	RailZ      float64     `json:"railZ"`
	HookDrop   float64     `json:"hookDrop"`
	CarcassX   float64     `json:"carcassX"`
	CarcassLen float64     `json:"carcassLen"`
	PedestalZ  float64     `json:"pedestalZ"`
	ShoulderZ  float64     `json:"shoulderZ"`
	L2         float64     `json:"l2"`
	L3         float64     `json:"l3"`
	Lw         float64     `json:"lw"`
	WorkDist   float64     `json:"workDist"`
	Regions    []RegionDef `json:"regions"`
}

type ImageRegion struct {
	ID       string  `json:"id"`
	CX       float64 `json:"cx"`
	CY       float64 `json:"cy"`
	HalfW    float64 `json:"halfW"`
	Coverage float64 `json:"coverage"`
}

// ImageInfo descreve uma fotografia do acervo preparada por tools/prepimg:
// dimensões da imagem de inspeção e, por região, posição e cobertura de
// gordura medida por limiar de cor (demonstração, não validado).
type ImageInfo struct {
	ID        string        `json:"id"`
	Source    string        `json:"source"`
	W         int           `json:"w"`
	H         int           `json:"h"`
	Coverage  float64       `json:"coverage"`
	FatRGB    [3]float64    `json:"fatRgb"`
	MuscleRGB [3]float64    `json:"muscleRgb"`
	Regions   []ImageRegion `json:"regions"`
}

// SystemInfo reúne a especificação estática do instrumento (Apêndices A e B).
type SystemInfo struct {
	Geometry    Geometry         `json:"geometry"`
	Images      []ImageInfo      `json:"images"`
	LEDs        []LEDState       `json:"leds"`
	MuscleRef   []float64        `json:"muscleRef"`
	FatRef      []float64        `json:"fatRef"`
	Species     []SpeciesProfile `json:"species"`
	Models      []ModelInfo      `json:"models"`
	Budget      []BudgetItem     `json:"budget"`
	PoseLabels  []string         `json:"poseLabels"`
	ClassLabels [5]string        `json:"classLabels"`
	ClassDesc   [5]string        `json:"classDesc"`
	ReachMM     int              `json:"reachMm"`
	ReqReachMM  [2]int           `json:"reqReachMm"`
	PayloadKg   float64          `json:"payloadKg"`
	JointLimits [6][2]float64    `json:"jointLimits"`
}

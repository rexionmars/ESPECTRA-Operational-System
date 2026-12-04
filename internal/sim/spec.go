package sim

import "carcass/internal/domain"

var profiles = map[domain.Species]domain.SpeciesProfile{
	domain.Ovino: {
		Species: domain.Ovino, Label: "Ovinos", Prefix: "OV",
		LineRateHr: 600, CycleLimitS: 30, LengthMM: [2]int{650, 800},
		WeightKg: [2]float64{11, 22}, MoveScale: 1.0,
	},
	domain.Caprino: {
		Species: domain.Caprino, Label: "Caprinos", Prefix: "CP",
		LineRateHr: 600, CycleLimitS: 30, LengthMM: [2]int{650, 800},
		WeightKg: [2]float64{9, 18}, MoveScale: 1.0,
	},
	domain.Bovino: {
		Species: domain.Bovino, Label: "Bovinos", Prefix: "BV",
		LineRateHr: 300, CycleLimitS: 12, LengthMM: [2]int{1200, 1800},
		WeightKg: [2]float64{110, 170}, MoveScale: 1.25,
	},
}

var speciesOrder = []domain.Species{domain.Ovino, domain.Caprino, domain.Bovino}

// Sequência de visita já na ordem ótima (busca exaustiva offline, 5! = 120).
var geometry = domain.Geometry{
	RailZ: 1900, HookDrop: 60, CarcassX: 900, CarcassLen: 750,
	PedestalZ: 1000, ShoulderZ: 1170,
	L2: 450, L3: 420, Lw: 100, WorkDist: 300,
	Regions: []domain.RegionDef{
		{ID: "coxao", Label: "Coxão", Frac: 0.20, FatBias: 0.02},
		{ID: "traseiro", Label: "Traseiro", Frac: 0.33, FatBias: 0.08},
		{ID: "lombo", Label: "Lombo", Frac: 0.47, FatBias: 0.05},
		{ID: "costela", Label: "Costela", Frac: 0.61, FatBias: -0.02},
		{ID: "paleta", Label: "Paleta", Frac: 0.75, FatBias: -0.08},
	},
}

// Reflectância relativa aproximada de músculo e gordura nas bandas dos LEDs.
// Valores ilustrativos para a simulação, coerentes com a tendência do modelo
// radiométrico do Apêndice A (gordura mais reflexiva; queda hídrica em 940 nm).
var leds = []domain.LEDState{
	{Band: "Azul", Wavelength: 450, Function: "Hemoglobina · hematomas"},
	{Band: "Verde", Wavelength: 530, Function: "Oximioglobina · textura"},
	{Band: "Vermelho", Wavelength: 630, Function: "Mioglobina · cor da carne"},
	{Band: "NIR1", Wavelength: 740, Function: "Absorção por lipídios"},
	{Band: "NIR2", Wavelength: 850, Function: "Composição (água, gordura)"},
	{Band: "NIR3", Wavelength: 940, Function: "Absorção hídrica"},
}

var muscleR = []float64{0.10, 0.12, 0.34, 0.48, 0.52, 0.46}
var fatR = []float64{0.62, 0.70, 0.76, 0.80, 0.78, 0.66}

// Bandas com risco de saturação em tecido adiposo (Seção 4.3 do projeto).
var saturationRisk = map[int]float64{530: 0.69, 740: 0.785}

var models = []domain.ModelInfo{
	{ID: "elm", Name: "ELM", Family: "Baseline tabular", InferenceMs: 250, Status: "não validado", Note: "Extreme Learning Machine sobre o vetor x ∈ R^d"},
	{ID: "rf", Name: "Random Forest ordinal", Family: "Ensemble", InferenceMs: 600, Status: "não validado", Note: "Penalização por distância entre classes"},
	{ID: "gb", Name: "Gradient Boosting ordinal", Family: "Ensemble", InferenceMs: 800, Status: "não validado", Note: "Penalização por distância entre classes"},
	{ID: "cnn", Name: "CNN leve + destilação", Family: "Edge", InferenceMs: 1200, Status: "não validado", Note: "Professor–aluno para hardware embarcado"},
}

// Desvio do estimador latente por modelo — parâmetro da simulação, não métrica.
var modelNoise = map[string]float64{"elm": 0.45, "rf": 0.38, "gb": 0.35, "cnn": 0.32}

var budget = []domain.BudgetItem{
	{Label: "Aquisição global (VIS)", Ms: 500, Comment: "segmentação + planejamento"},
	{Label: "Deslocamento (k = 5 poses)", Ms: 7500, Comment: "1,5 s/pose"},
	{Label: "Aquisição por pose (5 × 85 ms)", Ms: 400, Comment: "VIS + NIR + MSI"},
	{Label: "Transferência de dados", Ms: 1000, Comment: "CSI-2, 5 poses"},
	{Label: "Processamento e inferência", Ms: 2000, Comment: "fusão + classificador"},
	{Label: "Geração de certificado", Ms: 100, Comment: ""},
}

var jointLimits = [6][2]float64{{-170, 170}, {-60, 120}, {-160, 20}, {-180, 180}, {-120, 120}, {-180, 180}}

func SystemInfo() domain.SystemInfo {
	sp := make([]domain.SpeciesProfile, 0, len(speciesOrder))
	for _, s := range speciesOrder {
		sp = append(sp, profiles[s])
	}
	labels := make([]string, len(geometry.Regions))
	for i, r := range geometry.Regions {
		labels[i] = r.Label
	}
	return domain.SystemInfo{
		Geometry:    geometry,
		Images:      images,
		LEDs:        leds,
		MuscleRef:   muscleR,
		FatRef:      fatR,
		Species:     sp,
		Models:      models,
		Budget:      budget,
		PoseLabels:  labels,
		ClassLabels: domain.ClassLabels,
		ClassDesc:   domain.ClassDescriptions,
		ReachMM:     629,
		ReqReachMM:  [2]int{650, 800},
		PayloadKg:   1.9,
		JointLimits: jointLimits,
	}
}

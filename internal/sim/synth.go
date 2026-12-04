package sim

import (
	"math"
	"math/rand"

	"carcass/internal/domain"
)

func clamp(v, lo, hi float64) float64 { return math.Max(lo, math.Min(hi, v)) }
func round(v float64, d int) float64 {
	p := math.Pow(10, float64(d))
	return math.Round(v*p) / p
}

// latentScore é o acabamento "verdadeiro" (contínuo, 1–5) da carcaça simulada.
func latentScore(rng *rand.Rand, sp domain.Species) float64 {
	mean, sd := 2.6, 0.9
	switch sp {
	case domain.Caprino:
		mean, sd = 2.2, 0.8
	case domain.Bovino:
		mean, sd = 3.0, 0.9
	}
	return clamp(mean+rng.NormFloat64()*sd, 1, 5)
}

func coverageFromScore(z float64) float64 { return clamp(0.05+(z-1)*0.21, 0.02, 0.97) }

func scoreFromCoverage(mean float64) float64 { return 1 + (mean-0.05)/0.21 }

// synthRegion gera o bloco de atributos de uma pose a partir da cobertura de
// gordura da região (medida na foto ou derivada do escore latente).
func synthRegion(rng *rand.Rand, pose int, def domain.RegionDef, coverage, noise float64, seed int) domain.RegionFeatures {
	f := clamp(coverage+rng.NormFloat64()*noise, 0.01, 0.98)

	spec := make([]domain.BandReading, len(leds))
	for i, l := range leds {
		r := clamp(f*fatR[i]+(1-f)*muscleR[i]+rng.NormFloat64()*0.008, 0, 1)
		lim, risky := saturationRisk[l.Wavelength]
		spec[i] = domain.BandReading{
			Band: l.Band, Wavelength: l.Wavelength,
			Reflectance: round(r, 4), Saturated: risky && r > lim,
		}
	}
	r630, r850 := spec[2].Reflectance, spec[4].Reflectance
	h := 4 * f * (1 - f) // heterogeneidade músculo/gordura
	return domain.RegionFeatures{
		Pose: pose, Region: def.ID, FatCoverage: round(f, 4), Seed: seed,
		Lab: [3]float64{
			round(38+f*40+rng.NormFloat64()*1.2, 2),
			round(22-f*17+rng.NormFloat64()*0.8, 2),
			round(8+f*6+rng.NormFloat64()*0.6, 2),
		},
		NDI: round((r850-r630)/(r850+r630), 4),
		GLCM: domain.GLCM{
			Contrast:    round(0.8+6*h+rng.NormFloat64()*0.2, 3),
			Homogeneity: round(0.82-0.3*h+rng.NormFloat64()*0.01, 3),
			Energy:      round(0.35-0.2*h+rng.NormFloat64()*0.01, 3),
			Correlation: round(0.6+0.25*(1-h)+rng.NormFloat64()*0.02, 3),
		},
		Spectrum: spec,
	}
}

func sigmoid(x float64) float64 { return 1 / (1 + math.Exp(-x)) }

// classify simula um classificador ordinal de ligação cumulativa (logit)
// sobre a cobertura média estimada. Os limiares ficam no meio das classes.
func classify(rng *rand.Rand, regions []domain.RegionFeatures, model domain.ModelInfo, score func(float64) float64) *domain.Classification {
	var mean float64
	for _, r := range regions {
		mean += r.FatCoverage
	}
	mean /= float64(len(regions))
	sigma := modelNoise[model.ID]
	zHat := score(mean) + rng.NormFloat64()*sigma*0.6
	s := 0.12 + sigma*0.3

	var cum [4]float64
	for k := range cum {
		cum[k] = sigmoid((float64(k) + 1.5 - zHat) / s)
	}
	var p [5]float64
	p[0] = cum[0]
	for k := 1; k < 4; k++ {
		p[k] = cum[k] - cum[k-1]
	}
	p[4] = 1 - cum[3]

	best, exp := 0, 0.0
	for k := range p {
		p[k] = round(p[k], 4)
		exp += float64(k+1) * p[k]
		if p[k] > p[best] {
			best = k
		}
	}
	return &domain.Classification{
		Class: best + 1, ClassLabel: domain.ClassLabels[best],
		Probabilities: p, Confidence: p[best], Expected: round(exp, 3),
		Model: model.Name, FeatureDim: len(regions) * (3 + 1 + len(leds) + 4),
	}
}

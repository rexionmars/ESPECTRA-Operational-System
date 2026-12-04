package sim

import (
	"testing"

	"carcass/internal/cert"
)

func newTestSim(t *testing.T) *Simulator {
	t.Helper()
	signer, err := cert.NewSigner()
	if err != nil {
		t.Fatal(err)
	}
	return New(signer, nil)
}

func TestCycleProducesSignedCertificate(t *testing.T) {
	s := newTestSim(t)
	before := len(s.history)
	for i := 0; i < 600 && len(s.history) == before; i++ {
		s.step(50)
	}
	if len(s.history) != before+1 {
		t.Fatalf("nenhuma carcaça concluída; fase %q", s.phase)
	}
	c := s.history[len(s.history)-1]
	if c.Result == nil || c.Certificate == nil {
		t.Fatal("carcaça sem resultado ou certificado")
	}
	if len(c.Regions) != len(geometry.Regions) {
		t.Fatalf("esperadas %d regiões, obtidas %d", len(geometry.Regions), len(c.Regions))
	}
	var sum float64
	for _, p := range c.Result.Probabilities {
		sum += p
	}
	if sum < 0.99 || sum > 1.01 {
		t.Fatalf("probabilidades somam %.4f", sum)
	}
	if !s.Verify(*c.Certificate).Valid {
		t.Fatal("certificado recém-emitido não verifica")
	}
	tampered := *c.Certificate
	tampered.Class = tampered.Class%5 + 1
	if s.Verify(tampered).Valid {
		t.Fatal("certificado adulterado foi aceito")
	}
}

func TestIKReachesAllPoses(t *testing.T) {
	for _, r := range geometry.Regions {
		_, j := poseFor(r.Frac, geometry.WorkDist, 0)
		for i, lim := range jointLimits {
			if j[i] < lim[0] || j[i] > lim[1] {
				t.Errorf("%s: J%d = %.1f fora de [%.0f, %.0f]", r.ID, i+1, j[i], lim[0], lim[1])
			}
		}
	}
}

func TestImagesManifest(t *testing.T) {
	if len(images) == 0 {
		t.Fatal("manifesto de imagens vazio")
	}
	for _, im := range images {
		if len(im.Regions) != len(geometry.Regions) {
			t.Fatalf("%s: %d regiões, esperado %d", im.ID, len(im.Regions), len(geometry.Regions))
		}
	}
	prev := 0.0
	for _, c := range []float64{0, 0.2, 0.4, 0.6, 0.8, 1} {
		v := rankScore(c)
		if v < prev || v < 1 || v > 5 {
			t.Fatalf("rankScore(%.1f) = %.2f não é monotônico em [1, 5]", c, v)
		}
		prev = v
	}
}

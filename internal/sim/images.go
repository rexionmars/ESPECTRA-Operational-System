package sim

import (
	_ "embed"
	"encoding/json"
	"sort"

	"carcass/internal/domain"
)

// images.json é gerado por tools/prepimg a partir das fotografias do acervo.
// Está embutido no binário: após regerá-lo, recompile (o watcher do
// `wails dev` só observa arquivos .go).
//
//go:embed images.json
var imagesJSON []byte

var images = loadImages()

// coverageRank guarda a cobertura média de cada foto, ordenada, para mapear
// cobertura → escore latente pela posição relativa no acervo.
var coverageRank []float64

func loadImages() []domain.ImageInfo {
	var out []domain.ImageInfo
	if err := json.Unmarshal(imagesJSON, &out); err != nil {
		return nil
	}
	for _, im := range out {
		coverageRank = append(coverageRank, meanCoverage(im))
	}
	sort.Float64s(coverageRank)
	return out
}

func meanCoverage(im domain.ImageInfo) float64 {
	var m float64
	for _, r := range im.Regions {
		m += r.Coverage
	}
	return m / float64(max(len(im.Regions), 1))
}

func imageByID(id string) *domain.ImageInfo {
	for i := range images {
		if images[i].ID == id {
			return &images[i]
		}
	}
	return nil
}

// rankScore converte cobertura média em escore 1–5 pela posição (interpolada)
// entre as fotos do acervo. A cobertura por limiar de cor depende da
// iluminação de cada foto, então só a ordem relativa é usada.
func rankScore(mean float64) float64 {
	n := len(coverageRank)
	if n < 2 {
		return 1 + (mean-0.05)/0.21
	}
	i := sort.SearchFloat64s(coverageRank, mean)
	var q float64
	switch {
	case i <= 0:
		q = 0
	case i >= n:
		q = 1
	default:
		lo, hi := coverageRank[i-1], coverageRank[i]
		f := 0.0
		if hi > lo {
			f = (mean - lo) / (hi - lo)
		}
		q = (float64(i-1) + f) / float64(n-1)
	}
	return 1 + 4*q
}

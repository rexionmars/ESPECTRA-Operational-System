// Command prepimg prepara as fotografias de carcaça (PNG com fundo removido)
// para a interface: recorta pelo canal alfa, gera a imagem de inspeção (JPEG),
// a silhueta (PNG com alfa) e uma máscara de gordura por limiar de cor, e
// grava um manifesto com a cobertura por região.
//
// A máscara é um limiar simples de cor para demonstração — não é um
// segmentador validado contra anotação manual.
//
//	go run ./tools/prepimg -src "<dir com carcass000NN.png>"
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"log"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"golang.org/x/image/draw"
)

// Mesmas frações ao longo da carcaça usadas por internal/sim (gancho = 0).
var regions = []struct {
	ID   string
	Frac float64
}{
	{"coxao", 0.20}, {"traseiro", 0.33}, {"lombo", 0.47}, {"costela", 0.61}, {"paleta", 0.75},
}

const bandFrac = 0.12 // altura da faixa de cada região, em fração da carcaça

type Region struct {
	ID       string  `json:"id"`
	CX       float64 `json:"cx"`    // centro horizontal na imagem de inspeção (px)
	CY       float64 `json:"cy"`    // centro vertical (px)
	HalfW    float64 `json:"halfW"` // meia largura da carcaça na faixa (px)
	Coverage float64 `json:"coverage"`
}

type Entry struct {
	ID       string  `json:"id"`
	Source   string  `json:"source"`
	W        int     `json:"w"`
	H        int     `json:"h"`
	Coverage float64 `json:"coverage"`
	// Cor média (sRGB, 0–1) dos pixels de gordura e de músculo da foto,
	// usada para calibrar as bandas NIR/MSI simuladas a partir do VIS.
	FatRGB    [3]float64 `json:"fatRgb"`
	MuscleRGB [3]float64 `json:"muscleRgb"`
	Regions   []Region   `json:"regions"`
}

func main() {
	src := flag.String("src", "", "diretório com os PNGs de origem")
	out := flag.String("out", "frontend/src/assets/carcass", "diretório de saída das imagens")
	manifest := flag.String("manifest", "internal/sim/images.json", "manifesto consumido pelo simulador")
	skip := flag.String("skip", "carcass00005,carcass00010,carcass00021", "imagens excluídas (outros objetos no quadro)")
	fullH := flag.Int("full", 2400, "altura da imagem de inspeção")
	silH := flag.Int("sil", 640, "altura da silhueta")
	flag.Parse()
	if *src == "" {
		log.Fatal("-src é obrigatório")
	}
	if err := os.MkdirAll(*out, 0o755); err != nil {
		log.Fatal(err)
	}
	excluded := map[string]bool{}
	for _, s := range strings.Split(*skip, ",") {
		excluded[strings.TrimSpace(s)] = true
	}

	files, _ := filepath.Glob(filepath.Join(*src, "carcass*.png"))
	sort.Strings(files)
	var entries []Entry
	for _, f := range files {
		name := strings.TrimSuffix(filepath.Base(f), ".png")
		if excluded[name] {
			continue
		}
		e, err := process(f, name, *out, *fullH, *silH)
		if err != nil {
			log.Printf("%s: %v", name, err)
			continue
		}
		entries = append(entries, e)
		fmt.Printf("%s  %dx%d  cobertura %.1f%%\n", name, e.W, e.H, e.Coverage*100)
	}
	b, _ := json.MarshalIndent(entries, "", "  ")
	if err := os.WriteFile(*manifest, b, 0o644); err != nil {
		log.Fatal(err)
	}
}

func process(path, name, out string, fullH, silH int) (Entry, error) {
	f, err := os.Open(path)
	if err != nil {
		return Entry{}, err
	}
	defer f.Close()
	img, err := png.Decode(f)
	if err != nil {
		return Entry{}, err
	}

	bb := alphaBounds(img)
	if bb.Empty() {
		return Entry{}, fmt.Errorf("sem pixels opacos")
	}
	// Margem de 3% para não encostar o contorno na borda.
	pad := bb.Dy() * 3 / 100
	bb = image.Rect(bb.Min.X-pad, bb.Min.Y-pad, bb.Max.X+pad, bb.Max.Y+pad).Intersect(img.Bounds())

	full := resize(img, bb, fullH)
	W, H := full.Bounds().Dx(), full.Bounds().Dy()

	// Imagem de inspeção sobre fundo quase preto (JPEG não tem alfa).
	bg := image.NewRGBA(full.Bounds())
	draw.Draw(bg, bg.Bounds(), &image.Uniform{color.RGBA{10, 10, 12, 255}}, image.Point{}, draw.Src)
	draw.Draw(bg, bg.Bounds(), full, image.Point{}, draw.Over)
	if err := writeJPEG(filepath.Join(out, name+".jpg"), bg); err != nil {
		return Entry{}, err
	}

	sil := resize(img, bb, silH)
	if err := writePNG(filepath.Join(out, name+"-sil.png"), sil); err != nil {
		return Entry{}, err
	}

	// Máscara de gordura: paleta de 2 cores (transparente / verde).
	pal := color.Palette{color.RGBA{0, 0, 0, 0}, color.RGBA{92, 240, 142, 255}}
	mask := image.NewPaletted(full.Bounds(), pal)
	body := make([]bool, W*H)
	fat := make([]bool, W*H)
	var top, bottom = H, 0
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			r, g, b, a := full.At(x, y).RGBA()
			if a < 0xC000 {
				continue
			}
			i := y*W + x
			body[i] = true
			top = min(top, y)
			bottom = max(bottom, y)
			fat[i] = isFat(r, g, b)
		}
	}
	fat = majority(fat, body, W, H, 4)
	for i, f := range fat {
		if f {
			mask.SetColorIndex(i%W, i/W, 1)
		}
	}
	if err := writePNG(filepath.Join(out, name+"-fat.png"), mask); err != nil {
		return Entry{}, err
	}

	e := Entry{ID: name, Source: filepath.Base(path), W: W, H: H}
	var totBody, totFat int
	for _, i := range body {
		if i {
			totBody++
		}
	}
	for _, i := range fat {
		if i {
			totFat++
		}
	}
	e.Coverage = round(float64(totFat) / float64(max(totBody, 1)))

	var sumF, sumM [3]float64
	var nF, nM float64
	for i, in := range body {
		if !in {
			continue
		}
		r, g, b, _ := full.At(i%W, i/W).RGBA()
		px := [3]float64{float64(r) / 65535, float64(g) / 65535, float64(b) / 65535}
		for c := range px {
			if fat[i] {
				sumF[c] += px[c]
			} else {
				sumM[c] += px[c]
			}
		}
		if fat[i] {
			nF++
		} else {
			nM++
		}
	}
	for c := 0; c < 3; c++ {
		e.FatRGB[c] = round(sumF[c] / max(nF, 1))
		e.MuscleRGB[c] = round(sumM[c] / max(nM, 1))
	}

	length := float64(bottom - top)
	for _, r := range regions {
		cy := float64(top) + r.Frac*length
		y0 := int(cy - bandFrac*length/2)
		y1 := int(cy + bandFrac*length/2)
		var nb, nf int
		for y := max(y0, 0); y < min(y1, H); y++ {
			for x := 0; x < W; x++ {
				i := y*W + x
				if !body[i] {
					continue
				}
				nb++
				if fat[i] {
					nf++
				}
			}
		}
		// Na altura do coxão as pernas estão separadas: o centro da vista é o
		// maior trecho contínuo de carcaça na linha central da faixa.
		x0, x1 := widestRun(body, W, int(cy))
		e.Regions = append(e.Regions, Region{
			ID: r.ID, CX: float64(x0+x1) / 2, CY: math.Round(cy),
			HalfW:    float64(x1-x0) / 2,
			Coverage: round(float64(nf) / float64(max(nb, 1))),
		})
	}
	return e, nil
}

// isFat marca pixels claros cuja cromaticidade é pouco avermelhada
// (gordura de cobertura) em oposição ao músculo. Usar a fração r/(r+g+b)
// reduz a dependência do brilho, que varia entre fotos sem padronização.
func isFat(r, g, b uint32) bool {
	R, G, B := float64(r)/65535, float64(g)/65535, float64(b)/65535
	sum := R + G + B
	if sum < 0.9 {
		return false
	}
	// Etiqueta de papel e reflexos especulares: quase brancos ou neutros
	// (sem matiz). A gordura de cobertura é creme, com saturação ≈ 0,15–0,3.
	mx := math.Max(R, math.Max(G, B))
	mn := math.Min(R, math.Min(G, B))
	if mn > 0.8 || (mx > 0.45 && (mx-mn)/mx < 0.07) {
		return false
	}
	rc := R / sum
	gc := G / sum
	return rc < 0.405 && gc > 0.285
}

// widestRun devolve o maior trecho contínuo de pixels da carcaça na linha y.
func widestRun(body []bool, W, y int) (int, int) {
	best0, best1, start := 0, 0, -1
	for x := 0; x <= W; x++ {
		in := x < W && body[y*W+x]
		if in && start < 0 {
			start = x
		}
		if !in && start >= 0 {
			if x-start > best1-best0 {
				best0, best1 = start, x
			}
			start = -1
		}
	}
	return best0, best1
}

// majority suaviza a máscara: um pixel é gordura se a maioria da vizinhança
// (2r+1)² dentro da carcaça também for. Usa imagem integral.
func majority(fat, body []bool, W, H, r int) []bool {
	sf := make([]int32, (W+1)*(H+1))
	sb := make([]int32, (W+1)*(H+1))
	for y := 0; y < H; y++ {
		var rf, rb int32
		for x := 0; x < W; x++ {
			if fat[y*W+x] {
				rf++
			}
			if body[y*W+x] {
				rb++
			}
			sf[(y+1)*(W+1)+x+1] = sf[y*(W+1)+x+1] + rf
			sb[(y+1)*(W+1)+x+1] = sb[y*(W+1)+x+1] + rb
		}
	}
	box := func(s []int32, x0, y0, x1, y1 int) int32 {
		return s[y1*(W+1)+x1] - s[y0*(W+1)+x1] - s[y1*(W+1)+x0] + s[y0*(W+1)+x0]
	}
	out := make([]bool, len(fat))
	for y := 0; y < H; y++ {
		for x := 0; x < W; x++ {
			if !body[y*W+x] {
				continue
			}
			x0, y0, x1, y1 := max(x-r, 0), max(y-r, 0), min(x+r+1, W), min(y+r+1, H)
			out[y*W+x] = 2*box(sf, x0, y0, x1, y1) > box(sb, x0, y0, x1, y1)
		}
	}
	return out
}

func alphaBounds(img image.Image) image.Rectangle {
	b := img.Bounds()
	minX, minY, maxX, maxY := b.Max.X, b.Max.Y, b.Min.X, b.Min.Y
	for y := b.Min.Y; y < b.Max.Y; y++ {
		for x := b.Min.X; x < b.Max.X; x++ {
			if _, _, _, a := img.At(x, y).RGBA(); a > 0x8000 {
				minX, minY = min(minX, x), min(minY, y)
				maxX, maxY = max(maxX, x+1), max(maxY, y+1)
			}
		}
	}
	if maxX <= minX {
		return image.Rectangle{}
	}
	return image.Rect(minX, minY, maxX, maxY)
}

func resize(img image.Image, r image.Rectangle, h int) *image.RGBA {
	w := int(math.Round(float64(r.Dx()) * float64(h) / float64(r.Dy())))
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.CatmullRom.Scale(dst, dst.Bounds(), img, r, draw.Over, nil)
	return dst
}

func writeJPEG(path string, img image.Image) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	return jpeg.Encode(f, img, &jpeg.Options{Quality: 82})
}

func writePNG(path string, img image.Image) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	enc := png.Encoder{CompressionLevel: png.BestCompression}
	return enc.Encode(f, img)
}

func round(v float64) float64 { return math.Round(v*1e4) / 1e4 }

// Silhueta esquemática de carcaça ovina pendurada (vista dorsal), numa caixa
// 200 × 500. y = 8 é o gancho; y cresce em direção ao pescoço.
type P = [number, number]

const right: P[] = [
  [100, 142], [109, 134], [119, 100], [126, 50], [129, 20], [132, 8], [141, 6],
  [147, 18], [150, 48], [161, 84], [172, 120], [174, 160], [166, 194], [156, 224],
  [153, 252], [156, 282], [164, 320], [169, 356], [170, 392], [164, 428],
  [148, 452], [130, 468], [120, 486], [110, 497], [100, 500],
]

// Contorno fechado: lado direito de cima para baixo, esquerdo (espelhado) de baixo para cima.
const leftUp: P[] = right.slice(1, -1).map(([x, y]) => [200 - x, y] as P).reverse()
const loop: P[] = [...right, ...leftUp]

function catmullRom(pts: P[], closed = true) {
  const n = pts.length
  const at = (i: number) => pts[(i + n) % n]
  let d = `M${pts[0][0]} ${pts[0][1]}`
  const last = closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`
  }
  return d + (closed ? 'Z' : '')
}

export const CARCASS_PATH = catmullRom(loop)

const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${200 - Number(x)} ${y}`)

const halfDetails = [
  'M112 138 C132 160 150 180 160 212',
  'M118 382 C142 376 160 396 156 424',
  'M108 246 C126 256 140 256 150 250',
  ...[292, 308, 324, 340, 356].map(y => `M104 ${y} Q132 ${y + 6} ${160 + (y - 292) / 12} ${y + 14}`),
]

export const CARCASS_DETAILS = [
  'M100 150 L100 474',
  'M96 142 Q100 168 104 142',
  ...halfDetails,
  ...halfDetails.map(mirror),
]

export const HOOKS: P[] = [[62, 8], [138, 8]]

export const FIG_TOP = 8
export const FIG_LEN = 492

// Altura na figura correspondente a uma fração ao longo da carcaça.
export const fracToY = (frac: number) => FIG_TOP + frac * FIG_LEN

// Meia largura do contorno em y (interpolação linear do lado direito).
export function halfWidthAt(y: number) {
  const pts = right.slice(6)
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]
    if (y >= y1 && y <= y2) return x1 + ((x2 - x1) * (y - y1)) / (y2 - y1) - 100
  }
  return 50
}

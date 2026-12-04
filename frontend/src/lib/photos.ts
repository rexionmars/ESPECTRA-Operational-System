// Fotografias do acervo preparadas por tools/prepimg. Cada foto tem três
// arquivos: <id>.jpg (inspeção), <id>-sil.png (silhueta) e <id>-fat.png
// (máscara de gordura por limiar de cor — demonstração, não validada).
import {domain} from '../../wailsjs/go/models'

const files = import.meta.glob('../assets/carcass/*', {eager: true, query: '?url', import: 'default'}) as Record<string, string>
const url = (name: string) => files[`../assets/carcass/${name}`]

export interface Photo {
  info: domain.ImageInfo
  full: string
  sil: string
  fat: string
}

// Margem adicionada no recorte (3% da altura da carcaça em cada lado).
export const PAD = 0.03 / 1.06

const cache = new Map<string, Photo>()

export function photoFor(images: domain.ImageInfo[] | undefined, id: string | undefined | null): Photo | null {
  if (!id || !images) return null
  const hit = cache.get(id)
  if (hit) return hit
  const info = images.find(i => i.id === id)
  if (!info) return null
  const p = {info, full: url(`${id}.jpg`), sil: url(`${id}-sil.png`), fat: url(`${id}-fat.png`)}
  if (!p.full || !p.sil) return null
  cache.set(id, p)
  return p
}

// Borda esquerda da carcaça (px da foto) na altura y, interpolando as regiões.
export function photoEdgeAt(info: domain.ImageInfo, y: number) {
  const pts = info.regions.map(r => [r.cy, r.cx - r.halfW] as const)
  if (y <= pts[0][0]) return pts[0][1]
  for (let i = 0; i < pts.length - 1; i++) {
    const [y1, x1] = pts[i], [y2, x2] = pts[i + 1]
    if (y <= y2) return x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)
  }
  return pts[pts.length - 1][1]
}

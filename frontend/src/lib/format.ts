const nf = (d: number) => new Intl.NumberFormat('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d})
const nf0 = nf(0), nf1 = nf(1), nf2 = nf(2), nf3 = nf(3)

export const num = (v: number, d = 1) => (d === 0 ? nf0 : d === 1 ? nf1 : d === 2 ? nf2 : d === 3 ? nf3 : nf(d)).format(v)

export const secs = (ms: number, d = 1) => `${num(ms / 1000, d)} s`

export const pct = (v: number, d = 0) => `${num(v * 100, d)}%`

const pad = (n: number) => String(n).padStart(2, '0')

export const clock = (ts: number) => {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export const date = (ts: number) => {
  const d = new Date(ts)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`
}

export const shortHash = (h: string, n = 8) => (h.length > n * 2 ? `${h.slice(0, n)}…${h.slice(-n)}` : h)

export const speciesLabel: Record<string, string> = {ovino: 'Ovino', caprino: 'Caprino', bovino: 'Bovino'}

export const statusLabel: Record<string, string> = {
  queued: 'Na fila',
  inspecting: 'Em inspeção',
  classified: 'Classificada',
  review: 'Revisão humana',
}

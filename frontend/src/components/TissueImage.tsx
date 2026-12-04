import {useId} from 'react'

export type Modality = 'vis' | 'nir' | 'msi'

interface Props {
  seed: number
  coverage: number
  modality: Modality
  // Reflectâncias de músculo e gordura na banda exibida (NIR/MSI).
  muscleR?: number
  fatR?: number
  overlay?: boolean
  className?: string
}

// Aproximação da inversa da normal padrão (Acklam, precisão ~1e-3).
function invNorm(p: number): number {
  p = Math.min(Math.max(p, 1e-4), 1 - 1e-4)
  const a = [-39.696830, 220.946098, -275.928510, 138.357751, -30.664798, 2.506628]
  const b = [-54.476098, 161.585836, -155.698979, 66.801311, -13.280681]
  const c = [-0.007784894, -0.32239645, -2.40075827, -2.54973253, 4.37466414, 2.93816398]
  const d = [0.00778469571, 0.32246712, 2.445134137, 3.754408661]
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p > 1 - 0.02425) return -invNorm(1 - p)
  const q = p - 0.5, r = q * q
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
}

// O ruído fractal do SVG fica aproximadamente em N(0,5; 0,11) por canal.
// A tabela discreta liga o alfa acima do limiar que deixa `coverage` de área.
function thresholdTable(coverage: number, n = 96) {
  const t = 0.5 + 0.11 * invNorm(1 - coverage)
  return Array.from({length: n}, (_, i) => (i / n >= t ? 1 : 0)).join(' ')
}

export const INFERNO_STOPS = ['#000004', '#320a5e', '#781c6d', '#bc3754', '#ed6925', '#fbb61a', '#fcffa4']

function lerpHex(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

export function inferno(v: number) {
  const x = Math.min(Math.max(v, 0), 1) * (INFERNO_STOPS.length - 1)
  const i = Math.min(Math.floor(x), INFERNO_STOPS.length - 2)
  return lerpHex(INFERNO_STOPS[i], INFERNO_STOPS[i + 1], x - i)
}

const gray = (r: number) => {
  const v = Math.round(30 + r * 205).toString(16).padStart(2, '0')
  return `#${v}${v}${v}`
}

export function TissueImage({seed, coverage, modality, muscleR = 0.5, fatR = 0.78, overlay = false, className}: Props) {
  const id = useId().replace(/:/g, '')
  const table = thresholdTable(coverage)
  const muscle = modality === 'vis' ? '#7a1f1d' : modality === 'nir' ? gray(muscleR) : inferno(muscleR)
  const fat = modality === 'vis' ? '#e8d9b8' : modality === 'nir' ? gray(fatR) : inferno(fatR)
  const s = seed % 997

  return (
    <svg className={className} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`fib${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.09" numOctaves="3" seed={s + 7}/>
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.1"/>
        </filter>
        <filter id={`fat${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.016" numOctaves="4" seed={s} result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="a"/>
          <feComponentTransfer in="a" result="m">
            <feFuncA type="discrete" tableValues={table}/>
          </feComponentTransfer>
          <feGaussianBlur in="m" stdDeviation="0.8" result="mb"/>
          <feFlood floodColor={fat}/>
          <feComposite in2="mb" operator="in"/>
        </filter>
        <filter id={`seg${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.016" numOctaves="4" seed={s} result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="a"/>
          <feComponentTransfer in="a" result="m">
            <feFuncA type="discrete" tableValues={table}/>
          </feComponentTransfer>
          <feMorphology in="m" operator="erode" radius="1.4" result="e"/>
          <feComposite in="m" in2="e" operator="out" result="edge"/>
          <feFlood floodColor="#5cf08e" floodOpacity="0.16" result="fillc"/>
          <feComposite in="fillc" in2="m" operator="in" result="fill"/>
          <feFlood floodColor="#5cf08e" result="linec"/>
          <feComposite in="linec" in2="edge" operator="in" result="line"/>
          <feMerge>
            <feMergeNode in="fill"/>
            <feMergeNode in="line"/>
          </feMerge>
        </filter>
        <filter id={`grain${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed={s + 3}/>
          <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.10 0"/>
        </filter>
        <radialGradient id={`vig${id}`} cx="50%" cy="50%" r="70%">
          <stop offset="55%" stopColor="#000" stopOpacity="0"/>
          <stop offset="100%" stopColor="#000" stopOpacity="0.55"/>
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill={muscle}/>
      <rect width="400" height="300" fill={modality === 'vis' ? '#2a0605' : '#000'} filter={`url(#fib${id})`} opacity={modality === 'vis' ? 0.55 : 0.25}/>
      <rect width="400" height="300" filter={`url(#fat${id})`}/>
      {overlay && <rect width="400" height="300" filter={`url(#seg${id})`}/>}
      <rect width="400" height="300" filter={`url(#grain${id})`}/>
      <rect width="400" height="300" fill={`url(#vig${id})`}/>
    </svg>
  )
}

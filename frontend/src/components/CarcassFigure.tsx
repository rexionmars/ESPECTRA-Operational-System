import {useId} from 'react'
import {CARCASS_DETAILS, CARCASS_PATH, fracToY, halfWidthAt, HOOKS} from '../lib/shape'
import {PAD, Photo} from '../lib/photos'
import {pct} from '../lib/format'

export interface FigureRegion {
  label: string
  frac: number
  coverage?: number
  status?: string
}

interface Props {
  regions: FigureRegion[]
  photo?: Photo | null
  active?: number
  onSelect?: (i: number) => void
  labels?: boolean
  coverageFill?: boolean
  className?: string
}

// Carcaça com as regiões de inspeção P1–P5: fotografia do acervo quando
// houver, senão o desenho técnico esquemático. Caixa de 200 × 500.
export function CarcassFigure({regions, photo, active = -1, onSelect, labels = true, coverageFill = true, className}: Props) {
  const clip = useId()

  // Geometria das faixas (y, borda esquerda, borda direita) no espaço da figura.
  let bands: {y: number; x0: number; x1: number}[]
  let img: {x: number; y: number; w: number; h: number} | null = null
  if (photo) {
    const {w, h} = photo.info
    const k = 530 / h
    const box = {x: 100 - (w * k) / 2, y: 8 - PAD * h * k, w: w * k, h: h * k}
    img = box
    bands = photo.info.regions.map(r => ({
      y: box.y + r.cy * k,
      x0: box.x + (r.cx - r.halfW) * k,
      x1: box.x + (r.cx + r.halfW) * k,
    }))
  } else {
    bands = regions.map(r => {
      const y = fracToY(r.frac)
      const hw = halfWidthAt(y)
      return {y, x0: 100 - hw, x1: 100 + hw}
    })
  }
  const bandTop = (i: number) => (i === 0 ? -20 : (bands[i - 1].y + bands[i].y) / 2)
  const bandBottom = (i: number) => (i === bands.length - 1 ? 520 : (bands[i].y + bands[i + 1].y) / 2)

  return (
    <svg className={className} viewBox={`-10 -8 ${labels ? 400 : 220} 520`} role="img" aria-label="Mapa das regiões de inspeção">
      <defs>
        <clipPath id={clip}>
          {img ? regions.map((r, i) => r.coverage === undefined ? null : (
            <rect key={i} x={-10} width={220} y={bandTop(i)} height={bandBottom(i) - bandTop(i)}/>
          )) : <path d={CARCASS_PATH}/>}
        </clipPath>
      </defs>

      {img && photo ? (
        <>
          <image href={photo.sil} x={img.x} y={img.y} width={img.w} height={img.h} preserveAspectRatio="none"/>
          {coverageFill && (
            <image href={photo.fat} x={img.x} y={img.y} width={img.w} height={img.h} preserveAspectRatio="none"
                   clipPath={`url(#${clip})`} opacity={0.22}/>
          )}
        </>
      ) : (
        <>
          {HOOKS.map(([x, y], i) => (
            <g key={i} className="fig-hook">
              <line x1={x} y1={y - 16} x2={x} y2={y}/>
              <circle cx={x} cy={y - 18} r={3}/>
            </g>
          ))}
          <path d={CARCASS_PATH} className="fig-body"/>
          {coverageFill && (
            <g clipPath={`url(#${clip})`}>
              {regions.map((r, i) => r.coverage === undefined ? null : (
                <rect key={i} x={0} width={200} y={bandTop(i)} height={bandBottom(i) - bandTop(i)}
                      fill="var(--fat)" opacity={0.04 + r.coverage * 0.32}/>
              ))}
            </g>
          )}
          {CARCASS_DETAILS.map((d, i) => <path key={i} d={d} className="fig-detail"/>)}
          <path d={CARCASS_PATH} className="fig-outline"/>
        </>
      )}

      {regions.map((r, i) => {
        const {y, x0, x1} = bands[i]
        const on = i === active
        const done = r.status === 'done' || r.status === undefined
        const busy = r.status === 'moving' || r.status === 'capturing'
        return (
          <g key={i} className={`fig-region${on ? ' on' : ''}${busy ? ' busy' : ''}${done ? ' done' : ''}${img ? ' photo' : ''}`}
             onClick={onSelect ? () => onSelect(i) : undefined} style={onSelect ? {cursor: 'pointer'} : undefined}>
            <line x1={x0} x2={x1} y1={y} y2={y} className="fig-region-line"/>
            <circle cx={(x0 + x1) / 2} cy={y} r={on ? 7 : 5} className="fig-region-dot"/>
            {labels && (
              <>
                <line x1={x1 + 4} x2={214} y1={y} y2={y} className="fig-leader"/>
                <text x={220} y={y - 4} className="fig-label-id">P{i + 1}</text>
                <text x={246} y={y - 4} className="fig-label">{r.label}</text>
                {r.coverage !== undefined && (
                  <text x={220} y={y + 14} className="fig-label-sub">gordura {pct(r.coverage)}</text>
                )}
              </>
            )}
            {onSelect && <rect x={-10} width={labels ? 400 : 220} y={y - 26} height={52} fill="transparent"/>}
          </g>
        )
      })}
    </svg>
  )
}

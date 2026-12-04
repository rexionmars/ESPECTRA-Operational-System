import {useState} from 'react'
import {RegionFeatures} from '../lib/api'
import {CLASS_LABELS, classColor, classInk} from '../lib/grades'
import {num, pct, secs} from '../lib/format'

// ---------- Assinatura espectral ----------

interface SpectralProps {
  region: RegionFeatures | null
  muscleRef: number[]
  fatRef: number[]
  wavelengths: number[]
}

export function SpectralChart({region, muscleRef, fatRef, wavelengths}: SpectralProps) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 360, Hh = 190, L = 34, R = 12, T = 12, B = 26
  const x = (wl: number) => L + ((wl - 420) / (970 - 420)) * (W - L - R)
  const y = (v: number) => T + (1 - v) * (Hh - T - B)
  const line = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(wavelengths[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const vals = region?.spectrum.map(b => b.reflectance) ?? []

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="chart-svg" onMouseLeave={() => setHover(null)}>
        <rect x={x(700)} y={T} width={x(970) - x(700)} height={Hh - T - B} className="chart-band"/>
        <text x={x(700) + 4} y={T + 10} className="chart-note">NIR · caminho de transmissão</text>
        <line x1={x(700)} x2={x(700)} y1={T} y2={Hh - B} className="chart-cut"/>
        <text x={x(700) - 4} y={T + 10} className="chart-note" textAnchor="end">λc 700 nm</text>
        {[0, 0.25, 0.5, 0.75, 1].map(v => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="chart-grid"/>
            <text x={L - 6} y={y(v) + 3} className="chart-tick" textAnchor="end">{num(v, 2)}</text>
          </g>
        ))}
        {wavelengths.map(wl => (
          <text key={wl} x={x(wl)} y={Hh - 8} className="chart-tick" textAnchor="middle">{wl}</text>
        ))}
        <path d={line(muscleRef)} className="chart-ref" stroke="var(--muscle)"/>
        <path d={line(fatRef)} className="chart-ref" stroke="var(--fat)"/>
        {vals.length > 0 && <path d={line(vals)} className="chart-line"/>}
        {region?.spectrum.map((b, i) => (
          <g key={b.wavelength}>
            <circle cx={x(b.wavelength)} cy={y(b.reflectance)} r={hover === i ? 5.5 : 4} className="chart-dot"/>
            {b.saturated && <circle cx={x(b.wavelength)} cy={y(b.reflectance)} r={8} className="chart-sat"/>}
          </g>
        ))}
        {wavelengths.map((wl, i) => (
          <rect key={wl} x={x(wl) - 22} y={T} width={44} height={Hh - T - B} fill="transparent" onMouseEnter={() => setHover(i)}/>
        ))}
        {hover !== null && <line x1={x(wavelengths[hover])} x2={x(wavelengths[hover])} y1={T} y2={Hh - B} className="chart-cross"/>}
      </svg>
      <div className="chart-legend">
        <span><i className="lg-line accent"/>Região</span>
        <span><i className="lg-dash" style={{borderColor: 'var(--muscle)'}}/>Músculo (ref.)</span>
        <span><i className="lg-dash" style={{borderColor: 'var(--fat)'}}/>Gordura (ref.)</span>
        <span><i className="lg-ring"/>Saturação</span>
      </div>
      {hover !== null && region && (
        <div className="chart-tip">
          <b>{region.spectrum[hover].band} · {wavelengths[hover]} nm</b>
          <span>região {num(region.spectrum[hover].reflectance, 3)}</span>
          <span>músculo {num(muscleRef[hover], 2)} · gordura {num(fatRef[hover], 2)}</span>
          {region.spectrum[hover].saturated && <span className="warn-ink">sinal saturado</span>}
        </div>
      )}
    </div>
  )
}

// ---------- Probabilidades ordinais ----------

export function ProbabilityBars({probs, predicted, expected}: {probs: number[]; predicted: number; expected?: number}) {
  return (
    <div className="probs">
      {probs.map((p, i) => (
        <div key={i} className={`prob-row${i + 1 === predicted ? ' on' : ''}`} title={`${CLASS_LABELS[i]}: ${pct(p, 1)}`}>
          <span className="prob-k" style={{background: classColor(i + 1), color: classInk(i + 1)}}>{i + 1}</span>
          <span className="prob-label">{CLASS_LABELS[i]}</span>
          <span className="prob-track">
            <span className="prob-fill" style={{width: `${Math.max(p * 100, 0.8)}%`, background: classColor(i + 1)}}/>
          </span>
          <span className="prob-val">{pct(p, p < 0.1 ? 1 : 0)}</span>
        </div>
      ))}
      {expected !== undefined && (
        <div className="prob-expected">
          <span>valor esperado E[y]</span>
          <b>{num(expected, 2)}</b>
        </div>
      )}
    </div>
  )
}

// ---------- Escala ordinal ----------

export function OrdinalScale({value, expected}: {value: number; expected?: number}) {
  return (
    <div className="ordinal">
      <div className="ordinal-track">
        {CLASS_LABELS.map((l, i) => (
          <div key={l} className={`ordinal-seg${value === i + 1 ? ' on' : ''}`}>
            <span className="ordinal-swatch" style={{background: classColor(i + 1)}}/>
            <span className="ordinal-k">{i + 1}</span>
            <span className="ordinal-l">{l}</span>
          </div>
        ))}
        {expected !== undefined && (
          <span className="ordinal-marker" style={{left: `${((expected - 0.5) / 5) * 100}%`}}/>
        )}
      </div>
    </div>
  )
}

// ---------- Distribuição de classes ----------

export function ClassDistribution({counts}: {counts: number[]}) {
  const [hover, setHover] = useState<number | null>(null)
  const total = counts.reduce((a, b) => a + b, 0) || 1
  const max = Math.max(...counts, 1)
  return (
    <div className="dist" onMouseLeave={() => setHover(null)}>
      {counts.map((c, i) => (
        <div key={i} className={`dist-col${hover === i ? ' hover' : ''}`} onMouseEnter={() => setHover(i)}>
          <span className="dist-val">{c}</span>
          <span className="dist-bar-wrap">
            <span className="dist-bar" style={{height: `${(c / max) * 100}%`, background: classColor(i + 1)}}/>
          </span>
          <span className="dist-k">{i + 1}</span>
          <span className="dist-l">{CLASS_LABELS[i]}</span>
          {hover === i && <span className="dist-tip">{c} carcaças · {pct(c / total)}</span>}
        </div>
      ))}
    </div>
  )
}

// ---------- Histograma do tempo de ciclo ----------

export function CycleHistogram({cycles, budgetMs, limitMs, p95Ms}: {cycles: number[]; budgetMs: number; limitMs: number; p95Ms: number}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 760, Hh = 230, L = 30, R = 16, T = 24, B = 28
  const lo = 8000
  const hi = Math.max(16000, Math.ceil((Math.max(...cycles, limitMs <= 20000 ? limitMs : 0) + 1000) / 1000) * 1000)
  const step = 500
  const bins = Array.from({length: Math.ceil((hi - lo) / step)}, () => 0)
  cycles.forEach(c => {
    const i = Math.min(bins.length - 1, Math.max(0, Math.floor((c - lo) / step)))
    bins[i]++
  })
  const max = Math.max(...bins, 1)
  const x = (ms: number) => L + ((ms - lo) / (hi - lo)) * (W - L - R)
  const bw = (W - L - R) / bins.length
  const y = (v: number) => T + (1 - v / max) * (Hh - T - B)
  const marks = [
    {ms: budgetMs, label: `orçamento ${secs(budgetMs)}`, cls: 'mk-budget'},
    {ms: p95Ms, label: `p95 ${secs(p95Ms)}`, cls: 'mk-p95'},
    ...(limitMs <= hi ? [{ms: limitMs, label: `limite ${secs(limitMs, 0)}`, cls: 'mk-limit'}] : []),
  ]
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="chart-svg" onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map(f => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} className="chart-grid"/>
            <text x={L - 6} y={y(max * f) + 3} className="chart-tick" textAnchor="end">{Math.round(max * f)}</text>
          </g>
        ))}
        {bins.map((b, i) => b > 0 && (
          <path key={i} className={`hist-bar${hover === i ? ' hover' : ''}`}
                d={roundedTop(L + i * bw + 1, y(b), bw - 2, Hh - B - y(b), 3)}/>
        ))}
        {bins.map((_, i) => (
          <rect key={i} x={L + i * bw} y={T} width={bw} height={Hh - T - B} fill="transparent" onMouseEnter={() => setHover(i)}/>
        ))}
        {Array.from({length: (hi - lo) / 1000 + 1}, (_, i) => lo + i * 1000).filter((_, i) => i % 2 === 0).map(ms => (
          <text key={ms} x={x(ms)} y={Hh - 10} className="chart-tick" textAnchor="middle">{ms / 1000} s</text>
        ))}
        {marks.map((m, i) => (
          <g key={m.cls} className={m.cls}>
            <line x1={x(m.ms)} x2={x(m.ms)} y1={T - 6} y2={Hh - B}/>
            <text x={x(m.ms) + 4} y={T - 10 + (i % 2) * 0} textAnchor={x(m.ms) > W - 110 ? 'end' : 'start'} dx={x(m.ms) > W - 110 ? -8 : 0}>{m.label}</text>
          </g>
        ))}
        {limitMs > hi && (
          <text x={W - R} y={Hh - B - 6} textAnchor="end" className="chart-note">limite da espécie {secs(limitMs, 0)} →</text>
        )}
      </svg>
      {hover !== null && (
        <div className="chart-tip">
          <b>{secs(lo + hover * step)} – {secs(lo + (hover + 1) * step)}</b>
          <span>{bins[hover]} carcaças</span>
        </div>
      )}
    </div>
  )
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, h, w / 2)
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`
}

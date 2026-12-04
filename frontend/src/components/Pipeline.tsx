import {Carcass} from '../lib/api'
import {num, secs} from '../lib/format'

const short = (ms: number) => num(ms / 1000, ms < 1000 ? 2 : 1)

const SHORT: Record<string, string> = {
  global: 'Global VIS', plan: 'Planejamento', acquire: 'Multi-vista', transfer: 'Transferência',
  fusion: 'Fusão', inference: 'Classificação', certificate: 'Certificado',
}

// Linha do tempo do ciclo: a barra dá a cada etapa largura proporcional ao
// orçamento; a legenda abaixo usa colunas iguais para manter a leitura.
export function Pipeline({c, limitS}: {c: Carcass | null; limitS: number}) {
  if (!c) return <div className="pipeline idle mono">Trilho em movimento · aguardando próxima carcaça…</div>
  const elapsed = c.stages.reduce((a, s) => a + s.elapsedMs, 0)
  const budget = c.stages.reduce((a, s) => a + s.budgetMs, 0)
  const weight = (b: number) => Math.max(b, 160)
  const total = c.stages.reduce((a, s) => a + weight(s.budgetMs), 0)
  const over = elapsed > budget

  return (
    <div className="pipeline">
      <div className="pl-clock">
        <span className="label">Ciclo</span>
        <span className={`pl-time mono${over ? ' warn-ink' : ''}`}>{num(elapsed / 1000, 2)}<small>s</small></span>
        <span className="pl-sub mono">orçamento {secs(budget)}<br/>limite p95 {num(limitS, 0)} s</span>
      </div>
      <div className="pl-main">
        <div className="pl-track">
          {c.stages.map(s => {
            const f = s.actualMs ? Math.min(1, s.elapsedMs / s.actualMs) : 0
            return (
              <div key={s.id} className={`pl-bar ${s.status}`} style={{flexGrow: weight(s.budgetMs) / total}}>
                <span className="pl-fill" style={{width: `${f * 100}%`}}/>
                {s.id === 'acquire' && <PoseTicks c={c}/>}
              </div>
            )
          })}
        </div>
        <div className="pl-legend">
          {c.stages.map((s, i) => (
            <div key={s.id} className={`pl-item ${s.status}`}>
              <span className="pl-meta" title={s.label}><span className="pl-idx mono">{String(i + 1).padStart(2, '0')}</span>{SHORT[s.id] ?? s.label}</span>
              <span className="pl-nums mono">
                {s.status === 'pending' ? '—' : `${short(s.elapsedMs)} s`}
                <em>{s.budgetMs ? `/ ${short(s.budgetMs)}` : 'offline'}</em>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PoseTicks({c}: {c: Carcass}) {
  const total = c.poses.reduce((a, p) => a + p.moveMs + p.captureMs, 0)
  let acc = 0
  return (
    <>
      {c.poses.map((p, i) => {
        acc += p.moveMs + p.captureMs
        return (
          <span key={i} className={`pl-tick ${p.status}`} style={{left: `${(acc / total) * 100}%`}}>
            <b>P{i + 1}</b>
          </span>
        )
      })}
    </>
  )
}

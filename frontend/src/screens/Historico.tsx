import {useEffect, useMemo, useState} from 'react'
import {useStore} from '../lib/store'
import {api, CarcassSummary} from '../lib/api'
import {Panel, ClassBadge, Chip, Stat} from '../components/ui'
import {ClassDistribution, CycleHistogram} from '../components/charts'
import {clock, num, pct, secs, speciesLabel, statusLabel} from '../lib/format'
import {LOW_CONFIDENCE} from '../lib/grades'

export function Historico() {
  const {snap, go} = useStore()
  const [rows, setRows] = useState<CarcassSummary[]>([])
  const [cls, setCls] = useState(0)
  const [onlyReview, setOnlyReview] = useState(false)
  const classified = snap?.kpis.classified ?? 0

  useEffect(() => {
    api.history().then(setRows)
  }, [classified])

  const filtered = useMemo(
    () => rows.filter(r => (!cls || r.class === cls) && (!onlyReview || r.status === 'review' || r.flags.length > 0)),
    [rows, cls, onlyReview],
  )
  if (!snap) return null
  const k = snap.kpis
  const st = snap.station
  const limitMs = st.profile.cycleLimitS * 1000

  return (
    <div className="hist-grid">
      <div className="hist-stats">
        <Stat label="Carcaças classificadas" value={k.classified} sub={`${st.profile.label.toLowerCase()} · turno atual`}/>
        <Stat label="Confiança média" value={pct(k.meanConfidence, 1)} sub={`${k.review} abaixo de ${pct(LOW_CONFIDENCE)}`}/>
        <Stat label="Ciclo p50 / p95" value={`${num(k.cycleP50Ms / 1000, 1)} / ${num(k.cycleP95Ms / 1000, 1)}`} unit="s"
              tone={k.cycleP95Ms > limitMs ? 'danger' : undefined} sub={`limite ${st.profile.cycleLimitS} s no p95`}/>
        <Stat label="Vazão medida" value={num(k.throughputHr, 0)} unit="/h" sub={`linha ${st.profile.lineRateHr}/h · 1 estação`}/>
      </div>

      <Panel title="Distribuição por classe de acabamento" className="hist-dist">
        <ClassDistribution counts={k.classCounts}/>
      </Panel>
      <Panel title="Tempo de ciclo por carcaça" className="hist-cycle">
        <CycleHistogram cycles={rows.map(r => r.cycleMs)} budgetMs={st.budgetMs} limitMs={limitMs} p95Ms={k.cycleP95Ms}/>
      </Panel>

      <Panel className="hist-table" title="Registros"
             right={<>
               <div className="seg">
                 <button className={cls === 0 ? 'on' : ''} onClick={() => setCls(0)}>Todas</button>
                 {[1, 2, 3, 4, 5].map(n => <button key={n} className={cls === n ? 'on' : ''} onClick={() => setCls(n)}>{n}</button>)}
               </div>
               <button className={`btn ghost${onlyReview ? ' on' : ''}`} onClick={() => setOnlyReview(!onlyReview)}>Com alertas</button>
               <span className="mono muted">{filtered.length} de {rows.length}</span>
             </>}
             bodyClass="scroll flush">
        <table className="table sticky">
          <thead>
            <tr>
              <th>ID</th><th>Hora</th><th>Espécie</th><th>Etiqueta</th><th>Lote</th>
              <th className="num">Peso</th><th>Classe</th><th className="num">Confiança</th><th className="num">Ciclo</th><th>Status</th><th>Alertas</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(r => (
              <tr key={r.id} onClick={() => go('inspecao', r.id)}>
                <td className="mono">{r.id}</td>
                <td className="mono">{clock(r.finishedAt)}</td>
                <td>{speciesLabel[r.species]}</td>
                <td className="mono">{r.tag}</td>
                <td className="mono">{r.lot}</td>
                <td className="num">{num(r.hotWeightKg, 1)} kg</td>
                <td><ClassBadge k={r.class} size="sm" label/></td>
                <td className={`num ${r.confidence < LOW_CONFIDENCE ? 'warn-ink' : ''}`}>{pct(r.confidence, 1)}</td>
                <td className={`num ${r.cycleMs > limitMs ? 'danger-ink' : ''}`}>{secs(r.cycleMs)}</td>
                <td>{statusLabel[r.status]}</td>
                <td>{r.flags.slice(0, 1).map(f => <Chip key={f} tone="warn">{f}</Chip>)}{r.flags.length > 1 && <span className="muted mono"> +{r.flags.length - 1}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

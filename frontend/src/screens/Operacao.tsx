import {useState} from 'react'
import {useCarcass, useStore} from '../lib/store'
import {Carcass, CarcassSummary} from '../lib/api'
import {Panel, ClassBadge, Chip, Stat} from '../components/ui'
import {StationScene} from '../components/StationScene'
import {Pipeline} from '../components/Pipeline'
import {LogConsole} from '../components/LogConsole'
import {ProbabilityBars, ClassDistribution} from '../components/charts'
import {CarcassFigure} from '../components/CarcassFigure'
import {Icon} from '../components/Icon'
import {clock, num, pct, secs, statusLabel} from '../lib/format'
import {LOW_CONFIDENCE} from '../lib/grades'
import {photoFor} from '../lib/photos'

export function Operacao() {
  const {snap, info, go} = useStore()
  const [railTab, setRailTab] = useState('FILA')
  const [logTab, setLogTab] = useState('LOG')
  const lastId = snap?.recent?.[0]?.id ?? null
  const last = useCarcass(snap?.current ? null : lastId)
  if (!snap || !info) return null

  const c = snap.current
  const shown: Carcass | null = c ?? last ?? null
  const k = snap.kpis
  const st = snap.station
  const limitMs = st.profile.cycleLimitS * 1000
  const stations = st.capacityHr ? Math.ceil(st.profile.lineRateHr / st.capacityHr) : 0
  const activePose = c?.poses.findIndex(p => p.status === 'moving' || p.status === 'capturing') ?? -1

  return (
    <div className="op-grid">
      <Panel className="op-rail" tabs={['FILA', 'CLASSIFICADAS']} active={railTab} onTab={setRailTab}
             right={<span className="mono muted">{railTab === 'FILA' ? `${snap.queue.length + (c ? 1 : 0)}` : snap.recent.length}</span>}
             bodyClass="scroll">
        {railTab === 'FILA' ? (
          <div className="card-list">
            {c && <RailCard s={c} live onClick={() => go('inspecao', c.id)}
                            detail={activePose >= 0 ? `P${activePose + 1} · ${c.poses[activePose].label}` : c.stages.find(x => x.status === 'running')?.label}
                            progress={c.stages.reduce((a, x) => a + x.elapsedMs, 0) / c.stages.reduce((a, x) => a + x.actualMs, 0)}/>}
            {snap.queue.map((q, i) => <RailCard key={q.id} s={q} position={i + 1}/>)}
          </div>
        ) : (
          <div className="card-list">
            {snap.recent.map(r => <RailCard key={r.id} s={r} onClick={() => go('inspecao', r.id)}/>)}
          </div>
        )}
      </Panel>

      <div className="op-center">
        <Panel className="op-scene" title={`${st.name} · vista lateral`}
               right={<>
                 <Chip tone={snap.phase === 'transport' ? 'mute' : 'ok'}>{snap.phase === 'transport' ? 'TRILHO EM MOVIMENTO' : 'INSPECIONANDO'}</Chip>
                 <Chip tone="mute">J1–J6 {snap.robot.joints.map(v => num(v, 0)).join(' · ')}</Chip>
               </>}>
          <StationScene snap={snap} info={info}/>
        </Panel>
        <Panel className="op-pipeline" title={c ? `Pipeline · ${c.id}` : 'Pipeline'}>
          <Pipeline c={c ?? null} limitS={st.profile.cycleLimitS}/>
        </Panel>
      </div>

      <div className="op-right">
        <Panel title={c ? 'Carcaça em inspeção' : 'Última classificada'}
               right={shown && <button className="link" onClick={() => go('inspecao', shown.id)}>detalhes <Icon name="arrow" size={12}/></button>}>
          {shown ? <ResultCard c={shown} onCert={() => go('certificados', shown.id)}/> : null}
        </Panel>

        <Panel title="Turno" bodyClass="kpi-body">
          <div className="kpi-grid">
            <Stat label="Classificadas" value={k.classified} sub={`${k.review} em revisão humana`}/>
            <Stat label="Vazão medida" value={num(k.throughputHr, 0)} unit="/h" sub={`cadência da linha ${st.profile.lineRateHr}/h`}/>
            <Stat label="Ciclo p50" value={num(k.cycleP50Ms / 1000, 1)} unit="s" sub={`orçamento ${secs(st.budgetMs)}`}/>
            <Stat label="Ciclo p95" value={num(k.cycleP95Ms / 1000, 1)} unit="s" tone={k.cycleP95Ms > limitMs ? 'danger' : undefined}
                  sub={`limite ${st.profile.cycleLimitS} s · ${k.overLimit} acima`}/>
          </div>
          <div className={`capacity ${stations > 1 ? 'warn' : ''}`}>
            <Icon name={stations > 1 ? 'alert' : 'check'} size={14}/>
            <span>
              Takt da linha <b className="mono">{num(st.taktS, 1)} s</b> · capacidade de 1 braço <b className="mono">{num(st.capacityHr, 0)}/h</b>
              {stations > 1 && <> → <b>{stations} estações</b> para {st.profile.lineRateHr}/h</>}
            </span>
          </div>
          <ClassDistribution counts={k.classCounts}/>
        </Panel>

        <Panel className="op-log" tabs={['LOG', 'IA', 'QC', 'ALERTAS']} active={logTab} onTab={setLogTab} bodyClass="flush">
          <LogConsole filter={logTab}/>
        </Panel>
      </div>
    </div>
  )
}

function RailCard({s, live, position, detail, progress, onClick}: {
  s: CarcassSummary | Carcass
  live?: boolean
  position?: number
  detail?: string
  progress?: number
  onClick?: () => void
}) {
  const cls = 'stages' in s ? s.result?.class ?? 0 : s.class
  const conf = 'stages' in s ? s.result?.confidence ?? 0 : s.confidence
  const done = s.status === 'classified' || s.status === 'review'
  const {info} = useStore()
  const photo = photoFor(info?.images, s.image)
  return (
    <button className={`rail-card${live ? ' live' : ''}${photo ? ' has-thumb' : ''}`} onClick={onClick} disabled={!onClick}>
      {photo && <img className="rc-thumb" src={photo.sil} alt=""/>}
      <div className="rc-head">
        <span className="rc-id mono">{s.id}</span>
        {done ? <ClassBadge k={cls} size="sm"/> : position ? <span className="rc-pos mono">#{position}</span> : null}
      </div>
      <div className="rc-sub mono">{s.tag} · {s.lot} · {num(s.hotWeightKg, 1)} kg</div>
      <div className="rc-status mono">
        <span className="rc-bracket">[STATUS]</span> {live ? detail ?? statusLabel[s.status] : statusLabel[s.status]}
      </div>
      {live && progress !== undefined && (
        <div className="rc-progress"><span style={{width: `${Math.min(1, progress) * 100}%`}}/></div>
      )}
      {done && (
        <div className="rc-foot mono">
          <span>{clock(s.finishedAt)}</span>
          <span>{secs(s.cycleMs)}</span>
          <span className={conf < LOW_CONFIDENCE ? 'warn-ink' : ''}>conf {pct(conf)}</span>
        </div>
      )}
    </button>
  )
}

function ResultCard({c, onCert}: {c: Carcass; onCert: () => void}) {
  const {info} = useStore()
  const r = c.result
  const regions = info!.geometry.regions.map((g, i) => ({
    label: g.label, frac: g.frac,
    coverage: c.regions.find(x => x.pose === i)?.fatCoverage,
    status: c.poses[i]?.status,
  }))
  const active = c.poses.findIndex(p => p.status === 'moving' || p.status === 'capturing')
  const photo = photoFor(info!.images, c.image)
  return (
    <div className="result">
      <div className="result-fig">
        <CarcassFigure regions={regions} photo={photo} active={active} labels={false}/>
      </div>
      <div className="result-main">
        <div className="result-id mono">{c.id}</div>
        <div className="result-sub mono">{c.tag} · {num(c.hotWeightKg, 1)} kg · {c.lengthMm} mm</div>
        {r ? (
          <>
            <div className="result-class">
              <ClassBadge k={r.class} size="xl"/>
              <div>
                <b>{r.classLabel}</b>
                <span className={`mono ${r.confidence < LOW_CONFIDENCE ? 'warn-ink' : 'muted'}`}>confiança {pct(r.confidence)}</span>
              </div>
            </div>
            <ProbabilityBars probs={r.probabilities} predicted={r.class}/>
            {c.certificate ? (
              <button className="cert-line" onClick={onCert}>
                <Icon name="shield" size={14}/>
                <span className="mono">{c.certificate.id}</span>
                <span className="mono muted">Ed25519 {c.certificate.signature.slice(0, 10)}…</span>
              </button>
            ) : <div className="cert-line pending mono">certificado pendente…</div>}
          </>
        ) : (
          <div className="result-pending">
            <span className="label">Poses capturadas</span>
            <span className="mono big">{c.poses.filter(p => p.status === 'done').length}<small>/{c.poses.length}</small></span>
            <span className="muted">A classificação ordinal é calculada após a fusão das {c.poses.length} vistas.</span>
          </div>
        )}
        {c.flags.length > 0 && (
          <div className="flags">
            {c.flags.map(f => <Chip key={f} tone="warn"><Icon name="alert" size={11}/> {f}</Chip>)}
          </div>
        )}
      </div>
    </div>
  )
}

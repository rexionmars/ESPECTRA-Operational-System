import {useEffect, useState} from 'react'
import {useStore} from '../lib/store'
import {api} from '../lib/api'
import {Panel, Chip, KV} from '../components/ui'
import {Icon} from '../components/Icon'
import {num, secs} from '../lib/format'

const LED_COLORS: Record<number, string> = {450: '#4f7dff', 530: '#3fd27f', 630: '#ff5040', 740: '#b0364a', 850: '#8a3263', 940: '#63307a'}

export function Sistema() {
  const {snap, info} = useStore()
  const [model, setModel] = useState('')
  useEffect(() => {
    api.activeModel().then(setModel)
  }, [snap?.station.model])
  if (!snap || !info) return null
  const st = snap.station
  const stations = st.capacityHr ? Math.ceil(st.profile.lineRateHr / st.capacityHr) : 0
  const budgetTotal = info.budget.reduce((a, b) => a + b.ms, 0)

  return (
    <div className="sys-grid">
      <Panel title="Linha e espécie">
        <div className="seg wide">
          {info.species.map(s => (
            <button key={s.species} className={st.profile.species === s.species ? 'on' : ''} onClick={() => api.setSpecies(s.species)}>{s.label}</button>
          ))}
        </div>
        <div className="kv-grid">
          <KV k="Cadência da linha" v={`${st.profile.lineRateHr} cab/h`}/>
          <KV k="Takt" v={`${num(st.taktS, 1)} s`}/>
          <KV k="Limite de ciclo (p95)" v={`${st.profile.cycleLimitS} s`}/>
          <KV k="Comprimento" v={`${st.profile.lengthMm[0]}–${st.profile.lengthMm[1]} mm`}/>
          <KV k="Capacidade · 1 braço" v={`${num(st.capacityHr, 0)} cab/h`}/>
          <KV k="Estações necessárias" v={stations}/>
        </div>
        <p className="note">
          O objetivo do projeto é expresso como latência por carcaça, mas a linha impõe vazão: com um manipulador,
          a estação atende ~{num(st.capacityHr, 0)} cab/h. {stations > 1 && <b>Para {st.profile.lineRateHr} cab/h são necessárias {stations} estações em paralelo.</b>}
          {' '}O deslocamento entre poses consome a maior parte do orçamento.
        </p>
      </Panel>

      <Panel title="Modelo de classificação ordinal">
        <div className="model-list">
          {info.models.map(m => (
            <button key={m.id} className={`model${model === m.id ? ' on' : ''}`} onClick={() => api.setModel(m.id)}>
              <span className="radio"/>
              <span className="model-main">
                <b>{m.name}</b>
                <span className="muted">{m.family} · {m.note}</span>
              </span>
              <span className="mono muted">{m.inferenceMs} ms</span>
              <Chip tone="warn">{m.status}</Chip>
            </button>
          ))}
        </div>
        <p className="note">
          Nenhum modelo tem métrica de desempenho exibida: não há, até o momento, dataset com rótulo de grau atribuído por
          avaliadores independentes sobre a mesma imagem (requisitos N1–N4). As saídas desta interface são geradas pelo simulador.
        </p>
      </Panel>

      <Panel title="Cabeçote sensorial · divisor dicróico">
        <SensorHead seq={snap.robot.captureSeq} leds={info.leds.map(l => l.wavelength)}/>
        <table className="table compact">
          <thead><tr><th>LED</th><th className="num">λ (nm)</th><th>Função diagnóstica</th></tr></thead>
          <tbody>
            {info.leds.map(l => (
              <tr key={l.wavelength}>
                <td><span className="led-sw" style={{background: LED_COLORS[l.wavelength]}}/>{l.band}</td>
                <td className="num">{l.wavelength}</td>
                <td>{l.function}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel title="Manipulador · AR4 MK4 (protótipo)">
        <div className="joints">
          {snap.robot.joints.map((v, i) => {
            const [lo, hi] = info.jointLimits[i]
            const f = (v - lo) / (hi - lo)
            const z = (0 - lo) / (hi - lo)
            return (
              <div key={i} className="joint">
                <span className="mono">J{i + 1}</span>
                <span className="joint-track">
                  <i className="joint-zero" style={{left: `${z * 100}%`}}/>
                  <i className="joint-val" style={{left: `${f * 100}%`}}/>
                </span>
                <span className="mono num">{num(v, 1)}°</span>
              </div>
            )
          })}
        </div>
        <div className="kv-grid">
          <KV k="TCP x · y · z" v={`${snap.robot.tcp.slice(0, 3).map(v => num(v, 0)).join(' · ')} mm`}/>
          <KV k="Estado" v={snap.robot.moving ? 'em deslocamento' : snap.robot.targetPose < 0 ? 'visão global' : `em P${snap.robot.targetPose + 1}`}/>
          <KV k="Payload" v={`${num(info.payloadKg, 1)} kg`}/>
          <KV k="Alcance" v={<span className="warn-ink">{info.reachMm} mm</span>}/>
        </div>
        <div className="capacity warn">
          <Icon name="alert" size={14}/>
          <span>Alcance de {info.reachMm} mm abaixo do requisito operacional ({info.reqReachMm[0]}–{info.reqReachMm[1]} mm): aproximar a base ou adicionar eixo linear.</span>
        </div>
      </Panel>

      <Panel title="Orçamento de tempo por carcaça">
        <div className="budget-bar">
          {info.budget.map((b, i) => (
            <span key={b.label} style={{flexGrow: b.ms / budgetTotal}} className={`bb-${i}`} title={`${b.label}: ${secs(b.ms)}`}/>
          ))}
        </div>
        <table className="table compact">
          <tbody>
            {info.budget.map((b, i) => (
              <tr key={b.label}>
                <td><span className={`bb-sw bb-${i}`}/>{b.label}</td>
                <td className="muted">{b.comment}</td>
                <td className="num">{secs(b.ms)}</td>
              </tr>
            ))}
            <tr className="total">
              <td>Total estimado</td>
              <td className="muted">medido p50 {secs(snap.kpis.cycleP50Ms)} · p95 {secs(snap.kpis.cycleP95Ms)}</td>
              <td className="num">{secs(budgetTotal)}</td>
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel title="Calibração e sincronização" right={<Chip tone="mute">simulado</Chip>}>
        <ul className="checklist">
          <li><Icon name="check" size={14}/><div><b>Referência branca</b><span>Spectralon R = 0,99 · correção de campo plano</span></div></li>
          <li><Icon name="check" size={14}/><div><b>Dark frame</b><span>Subtração de corrente escura por sessão</span></div></li>
          <li><Icon name="check" size={14}/><div><b>Registro VIS ↔ NIR/MSI</b><span>Homografia por alvos fiduciais</span></div></li>
          <li><Icon name="check" size={14}/><div><b>Sincronização</b><span>LEDs por controlador de tempo real · obturador por TTL</span></div></li>
          <li className="warn"><Icon name="alert" size={14}/><div><b>Luz ambiente</b><span>Sem bloqueio no cabeçote · risco de contaminação das bandas MSI</span></div></li>
          <li className="warn"><Icon name="alert" size={14}/><div><b>Saturação 530 / 740 nm</b><span>Tecido adiposo de alta reflectância · reduzir exposição ou corrente</span></div></li>
        </ul>
      </Panel>
    </div>
  )
}

// Caminho óptico: lente C-mount → dicróico 45° → VIS (reflexão) e NIR (transmissão).
function SensorHead({seq, leds}: {seq: number; leds: number[]}) {
  const [flash, setFlash] = useState(-1)
  useEffect(() => {
    let i = 0
    setFlash(0)
    const t = setInterval(() => {
      i++
      if (i >= leds.length) {
        clearInterval(t)
        setFlash(-1)
      } else setFlash(i)
    }, 70)
    return () => clearInterval(t)
  }, [seq, leds.length])

  return (
    <svg viewBox="0 0 450 170" className="optics">
      <text x="10" y="18" className="op-cap">CARCAÇA</text>
      <line x1="30" y1="30" x2="30" y2="150" className="op-surface"/>
      {leds.map((wl, i) => (
        <circle key={wl} cx={78} cy={48 + i * 15} r={5} fill={LED_COLORS[wl]} className={`op-led${flash === i ? ' on' : ''}`}/>
      ))}
      <text x="66" y="160" className="op-cap">6 LEDs</text>
      <line x1="30" y1="90" x2="330" y2="90" className="op-beam"/>
      <rect x="110" y="68" width="40" height="44" rx="6" className="op-lens"/>
      <text x="104" y="60" className="op-cap">C-MOUNT</text>
      <line x1="200" y1="60" x2="240" y2="120" className="op-dichroic"/>
      <text x="206" y="138" className="op-cap">λc 700 nm</text>
      <line x1="220" y1="90" x2="220" y2="34" className="op-beam vis"/>
      <rect x="194" y="10" width="52" height="24" rx="4" className="op-sensor"/>
      <text x="254" y="22" className="op-cap">VIS · Bayer IMX477</text>
      <text x="254" y="34" className="op-cap dim">400–700 nm · reflexão</text>
      <rect x="330" y="72" width="24" height="36" rx="4" className="op-sensor"/>
      <text x="300" y="126" className="op-cap">NIR/MSI · mono IMX477</text>
      <text x="300" y="138" className="op-cap dim">700–1000 nm · transmissão</text>
    </svg>
  )
}

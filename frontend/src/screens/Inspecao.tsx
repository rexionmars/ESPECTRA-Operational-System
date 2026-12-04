import {useEffect, useState} from 'react'
import {useCarcass, useStore} from '../lib/store'
import {Carcass, SystemInfo} from '../lib/api'
import {Panel, ClassBadge, Chip, KV, Empty} from '../components/ui'
import {Modality, TissueImage} from '../components/TissueImage'
import {CarcassFigure} from '../components/CarcassFigure'
import {OrdinalScale, ProbabilityBars, SpectralChart} from '../components/charts'
import {Icon} from '../components/Icon'
import {num, pct, secs, statusLabel} from '../lib/format'
import {LOW_CONFIDENCE} from '../lib/grades'
import {photoFor, Photo} from '../lib/photos'
import {RegionPhoto} from '../components/RegionPhoto'

export function Inspecao() {
  const {snap, info, selectedId, select, go} = useStore()
  const fallback = snap?.current?.id ?? snap?.recent?.[0]?.id ?? null
  // ?id=last abre a última carcaça classificada (útil para apresentação).
  const id = selectedId === 'last' ? snap?.recent?.[0]?.id ?? null : selectedId ?? fallback
  const c = useCarcass(id)
  const [pose, setPose] = useState(0)
  const params = new URLSearchParams(location.search)
  const [mod, setMod] = useState<Modality>(() => (['vis', 'nir', 'msi'].includes(params.get('mod') ?? '') ? params.get('mod') as Modality : 'vis'))
  const [band, setBand] = useState(() => Math.min(5, Math.max(0, Number(params.get('band')) || 0)))
  const [overlay, setOverlay] = useState(true)

  // Ao acompanhar a carcaça ao vivo, a vista segue a pose em aquisição.
  const livePose = c?.status === 'inspecting' ? c.poses.findIndex(p => p.status === 'moving' || p.status === 'capturing') : -1
  useEffect(() => {
    if (livePose >= 0) setPose(livePose)
  }, [livePose])

  if (!snap || !info) return null
  const options = [
    ...(snap.current ? [snap.current.id] : []),
    ...snap.recent.map(r => r.id),
  ]
  if (id && !options.includes(id)) options.push(id)

  const region = c?.regions.find(r => r.pose === pose) ?? null
  const photo = photoFor(info.images, c?.image)
  const bi = mod === 'nir' ? 4 : band
  const bandRefs = {muscle: info.muscleRef[mod === 'nir' ? 4 : band], fat: info.fatRef[mod === 'nir' ? 4 : band]}

  return (
    <div className="insp-grid">
      <Panel className="insp-views" title="Vistas · 5 poses" bodyClass="scroll">
        {c ? c.poses.map((p, i) => {
          const r = c.regions.find(x => x.pose === i)
          return (
            <button key={i} className={`view-tile${i === pose ? ' on' : ''} ${p.status}`} onClick={() => setPose(i)}>
              <div className="vt-head mono">
                <span>P{i + 1} · {p.label.split(' · ')[0].toUpperCase()}</span>
                <span className="vt-status">{p.status === 'done' ? pct(r?.fatCoverage ?? 0) : p.status === 'pending' ? '—' : p.status === 'moving' ? 'MOVENDO' : 'CAPTURANDO'}</span>
              </div>
              <div className="vt-img">
                {r && photo ? <RegionPhoto photo={photo} region={i} modality={mod} muscleR={bandRefs.muscle} fatR={bandRefs.fat} wavelength={info.leds[bi].wavelength} overlay={overlay}/>
                 : r ? <TissueImage seed={r.seed} coverage={r.fatCoverage} modality={mod} muscleR={bandRefs.muscle} fatR={bandRefs.fat} overlay={overlay}/>
                   : <div className={`vt-wait ${p.status}`}><span/></div>}
              </div>
            </button>
          )
        }) : <Empty>Nenhuma carcaça selecionada</Empty>}
      </Panel>

      <div className="insp-center">
        <Panel className="insp-viewer"
               title={
                 <select className="select mono" value={id ?? ''} onChange={e => select(e.target.value)}>
                   {options.map(o => <option key={o} value={o}>{o}{o === snap.current?.id ? ' · ao vivo' : ''}</option>)}
                 </select>
               }
               right={<>
                 <div className="seg">
                   {(['vis', 'nir', 'msi'] as Modality[]).map(m => (
                     <button key={m} className={mod === m ? 'on' : ''} onClick={() => setMod(m)}>{m.toUpperCase()}</button>
                   ))}
                 </div>
                 {mod === 'msi' && (
                   <div className="seg">
                     {info.leds.map((l, i) => (
                       <button key={l.wavelength} className={band === i ? 'on' : ''} onClick={() => setBand(i)}>{l.wavelength}</button>
                     ))}
                   </div>
                 )}
                 <button className={`btn ghost${overlay ? ' on' : ''}`} onClick={() => setOverlay(!overlay)}>
                   <Icon name="layers" size={14}/> Segmentação
                 </button>
               </>}>
          {c ? <Viewer c={c} photo={photo} pose={pose} mod={mod} band={band} overlay={overlay} info={info} onPose={setPose}/> : <Empty>—</Empty>}
        </Panel>

        <Panel className="insp-table" title={<>Atributos fundidos por região {c?.result && <span className="muted mono"> · x ∈ R<sup>{c.result.featureDim}</sup></span>}</>}>
          {c && <FeatureTable c={c} pose={pose} onPose={setPose}/>}
        </Panel>
      </div>

      <div className="insp-right">
        <Panel title="Classificação ordinal · IN 9/2004"
               right={c?.certificate && <button className="link" onClick={() => go('certificados', c.id)}>certificado <Icon name="arrow" size={12}/></button>}>
          {c?.result ? (
            <div className="cls-block">
              <div className="cls-head">
                <ClassBadge k={c.result.class} size="lg"/>
                <div>
                  <b>{c.result.classLabel}</b>
                  <span className="muted">{info.classDesc[c.result.class - 1]}</span>
                </div>
              </div>
              <OrdinalScale value={c.result.class} expected={c.result.expected}/>
              <ProbabilityBars probs={c.result.probabilities} predicted={c.result.class} expected={c.result.expected}/>
              <div className="kv-grid">
                <KV k="Modelo" v={c.result.model} wide/>
                <KV k="Confiança" v={<span className={c.result.confidence < LOW_CONFIDENCE ? 'warn-ink' : ''}>{pct(c.result.confidence, 1)}</span>}/>
                <KV k="Ciclo" v={c.cycleMs ? secs(c.cycleMs) : '—'}/>
                <KV k="Status" v={statusLabel[c.status]}/>
              </div>
              {c.flags.length > 0 && <div className="flags">{c.flags.map(f => <Chip key={f} tone="warn">{f}</Chip>)}</div>}
            </div>
          ) : (
            <Empty>{c ? `Aguardando fusão das vistas (${c.regions.length}/${c.poses.length})` : '—'}</Empty>
          )}
        </Panel>
        <Panel title={`Assinatura espectral · P${pose + 1}`}>
          <SpectralChart region={region} muscleRef={info.muscleRef} fatRef={info.fatRef} wavelengths={info.leds.map(l => l.wavelength)}/>
        </Panel>
      </div>
    </div>
  )
}

function Viewer({c, photo, pose, mod, band, overlay, info, onPose}: {
  c: Carcass; photo: Photo | null; pose: number; mod: Modality; band: number; overlay: boolean; info: SystemInfo; onPose: (i: number) => void
}) {
  const p = c.poses[pose]
  const r = c.regions.find(x => x.pose === pose)
  const led = info.leds[band]
  const bi = mod === 'nir' ? 4 : band
  const simNote = photo && mod !== 'vis' ? ' · simulado a partir do VIS' : ''
  const modLabel = (mod === 'vis' ? 'VIS · Bayer 400–700 nm · reflexão do dicróico'
    : mod === 'nir' ? 'NIR · mono 850 nm · transmissão do dicróico'
    : `MSI · LED ${led.wavelength} nm (${led.band}) · ${led.function}`) + simNote
  const regions = info.geometry.regions.map((g, i) => ({
    label: g.label, frac: g.frac, coverage: c.regions.find(x => x.pose === i)?.fatCoverage, status: c.poses[i]?.status,
  }))

  return (
    <div className="viewer">
      {r && photo ? (
        <RegionPhoto className="viewer-img" photo={photo} region={pose} modality={mod} muscleR={info.muscleRef[bi]} fatR={info.fatRef[bi]}
                     wavelength={info.leds[bi].wavelength} overlay={overlay}/>
      ) : r ? (
        <TissueImage className="viewer-img" seed={r.seed} coverage={r.fatCoverage} modality={mod}
                     muscleR={info.muscleRef[bi]} fatR={info.fatRef[bi]} overlay={overlay}/>
      ) : (
        <div className={`viewer-wait ${p?.status}`}>
          <span className="mono">{p?.status === 'pending' ? 'AGUARDANDO POSE' : p?.status === 'moving' ? 'MANIPULADOR EM DESLOCAMENTO' : 'CAPTURANDO VIS · NIR · MSI'}</span>
        </div>
      )}
      <div className="hud">
        <span className="hud-corner tl"/><span className="hud-corner tr"/><span className="hud-corner bl"/><span className="hud-corner br"/>
        <div className="hud-tl mono">
          <b>P{pose + 1} · {p?.label.toUpperCase()}</b>
          <span>{modLabel}</span>
          {p && <span>TCP x {num(p.tcp[0], 0)} · y {num(p.tcp[1], 0)} · z {num(p.tcp[2], 0)} mm</span>}
        </div>
        {r && (
          <div className="hud-tr mono">
            <span>COBERTURA</span>
            <b>{pct(r.fatCoverage, 1)}</b>
            {mod !== 'vis' && <span>R {num(r.spectrum[bi].reflectance, 3)}{r.spectrum[bi].saturated ? ' · SAT' : ''}</span>}
          </div>
        )}
        <div className="hud-cross"/>
        <div className="hud-scale mono"><span/>20 mm</div>
        {mod === 'msi' && <div className="hud-cmap mono"><span>0</span><i/><span>1</span></div>}
        <div className="hud-map">
          <CarcassFigure regions={regions} photo={photo} active={pose} labels={false} onSelect={onPose} coverageFill={false}/>
        </div>
      </div>
    </div>
  )
}

function FeatureTable({c, pose, onPose}: {c: Carcass; pose: number; onPose: (i: number) => void}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Pose</th><th>Região</th><th className="num">Gordura</th>
            <th className="num">L*</th><th className="num">a*</th><th className="num">b*</th>
            <th className="num">NDI 850/630</th><th className="num">GLCM contr.</th><th className="num">Homog.</th>
          </tr>
        </thead>
        <tbody>
          {c.poses.map((p, i) => {
            const r = c.regions.find(x => x.pose === i)
            return (
              <tr key={i} className={i === pose ? 'on' : ''} onClick={() => onPose(i)}>
                <td className="mono">P{i + 1}</td>
                <td>{p.label}</td>
                {r ? (
                  <>
                    <td className="num"><span className="cov-bar"><i style={{width: `${r.fatCoverage * 100}%`}}/></span>{pct(r.fatCoverage, 1)}</td>
                    <td className="num">{num(r.lab[0], 1)}</td>
                    <td className="num">{num(r.lab[1], 1)}</td>
                    <td className="num">{num(r.lab[2], 1)}</td>
                    <td className="num">{num(r.ndi, 3)}</td>
                    <td className="num">{num(r.glcm.contrast, 2)}</td>
                    <td className="num">{num(r.glcm.homogeneity, 3)}</td>
                  </>
                ) : <td colSpan={7} className="muted mono">{p.status === 'pending' ? 'aguardando' : p.status === 'moving' ? 'em deslocamento' : 'capturando'}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

import {ReactNode, useEffect, useMemo, useState} from 'react'
import {useCarcass, useStore} from '../lib/store'
import {api, CarcassSummary, VerifyResult} from '../lib/api'
import {Panel, ClassBadge, KV, Empty} from '../components/ui'
import {CarcassFigure} from '../components/CarcassFigure'
import {OrdinalScale} from '../components/charts'
import {Icon} from '../components/Icon'
import {clock, date, num, pct, secs, speciesLabel} from '../lib/format'
import {CLASS_LABELS} from '../lib/grades'
import {photoFor} from '../lib/photos'

export function Certificados() {
  const {snap, selectedId, select} = useStore()
  const [list, setList] = useState<CarcassSummary[]>([])
  const [q, setQ] = useState('')
  const classified = snap?.kpis.classified ?? 0

  useEffect(() => {
    api.history().then(setList)
  }, [classified])

  const filtered = useMemo(() => list.filter(c => c.id.toLowerCase().includes(q.toLowerCase()) || c.tag.toLowerCase().includes(q.toLowerCase())), [list, q])
  const id = selectedId && list.some(l => l.id === selectedId) ? selectedId : filtered[0]?.id ?? null

  return (
    <div className="cert-grid">
      <Panel title="Emitidos" right={<span className="mono muted">{list.length}</span>} bodyClass="scroll flush">
        <div className="search">
          <Icon name="search" size={14}/>
          <input placeholder="Buscar ID ou etiqueta" value={q} onChange={e => setQ(e.target.value)}/>
        </div>
        <div className="cert-list">
          {filtered.map(c => (
            <button key={c.id} className={`cert-item${c.id === id ? ' on' : ''}`} onClick={() => select(c.id)}>
              <ClassBadge k={c.class} size="sm"/>
              <span className="ci-main">
                <span className="mono">CQ-{c.id}</span>
                <span className="muted mono">{clock(c.finishedAt)} · {c.tag} · conf {pct(c.confidence)}</span>
              </span>
              {c.status === 'review' && <Icon name="alert" size={14} className="warn-ink"/>}
            </button>
          ))}
        </div>
      </Panel>
      {id ? <Sheet id={id}/> : <Panel><Empty>Nenhum certificado emitido</Empty></Panel>}
    </div>
  )
}

function Sheet({id}: {id: string}) {
  const {info} = useStore()
  const c = useCarcass(id)
  const [tamper, setTamper] = useState(false)
  const [res, setRes] = useState<VerifyResult | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setRes(null)
    setTamper(false)
  }, [id])

  if (!c || !info) return <Panel><Empty>Carregando…</Empty></Panel>
  const cert = c.certificate
  if (!cert || !c.result) return <Panel><Empty>Certificado ainda não emitido</Empty></Panel>

  const shownClass = tamper ? (cert.class % 5) + 1 : cert.class
  const verify = async () => {
    setBusy(true)
    const payload = tamper ? {...cert, class: shownClass, classLabel: CLASS_LABELS[shownClass - 1]} : cert
    setRes(await api.verify(payload))
    setBusy(false)
  }
  const regions = info.geometry.regions.map((g, i) => ({
    label: g.label, frac: g.frac, coverage: c.regions.find(x => x.pose === i)?.fatCoverage,
  }))

  return (
    <section className="sheet">
      <header className="sheet-head">
        <h1>{c.id}</h1>
        <span className="sheet-kind">Certificado digital de qualidade</span>
        <span className="sheet-code mono">{cert.id}</span>
      </header>

      <div className="sheet-meta">
        <span><em>Emitido</em> {date(cert.timestamp)} {clock(cert.timestamp)}</span>
        <span><em>Origem</em> {cert.origin}</span>
      </div>

      <div className="sheet-body">
        <div className="sheet-sections">
          <Section n="01" title="Classificação">
            <div className="sheet-class">
              <ClassBadge k={shownClass} size="xl"/>
              <div>
                <b className={tamper ? 'danger-ink' : ''}>{CLASS_LABELS[shownClass - 1]}</b>
                <span>Acabamento · escala ordinal IN nº 9/2004 (MAPA)</span>
              </div>
            </div>
            <OrdinalScale value={shownClass} expected={tamper ? undefined : c.result.expected}/>
            <div className="kv-grid">
              <KV k="Score" v={num(cert.score, 4)}/>
              <KV k="Valor esperado" v={num(c.result.expected, 2)}/>
            </div>
          </Section>

          <Section n="02" title="Identificação">
            <div className="kv-grid">
              <KV k="Espécie" v={speciesLabel[cert.species]}/>
              <KV k="Etiqueta" v={c.tag}/>
              <KV k="Lote" v={c.lot}/>
              <KV k="Peso quente" v={`${num(c.hotWeightKg, 1)} kg`}/>
              <KV k="Comprimento" v={`${c.lengthMm} mm`}/>
              <KV k="Carcaça" v={cert.carcassId}/>
            </div>
          </Section>

          <Section n="03" title="Evidência">
            <div className="kv-grid">
              <KV k="Poses" v={`${c.regions.length} de ${c.poses.length}`}/>
              <KV k="Modalidades" v="VIS · NIR · MSI (6 LEDs)"/>
              <KV k="Modelo" v={cert.model}/>
              <KV k="Vetor de atributos" v={`R^${c.result.featureDim}`}/>
              <KV k="Tempo de ciclo" v={secs(c.cycleMs)}/>
              <KV k="Confiança" v={pct(c.result.confidence, 1)}/>
            </div>
          </Section>

          <Section n="04" title="Assinatura">
            <div className="sig">
              <span className="label">Payload SHA-256</span>
              <code>{cert.payloadSha256}</code>
              <span className="label">Assinatura Ed25519</span>
              <code>{cert.signature}</code>
              <span className="label">Chave pública · {cert.keyId}</span>
              <code>{cert.publicKey}</code>
            </div>
            <div className="verify-row">
              <button className="btn primary" onClick={verify} disabled={busy}>
                <Icon name="shield" size={14}/> Verificar assinatura
              </button>
              <label className="toggle">
                <input type="checkbox" checked={tamper} onChange={e => { setTamper(e.target.checked); setRes(null) }}/>
                <span>Simular adulteração da classe</span>
              </label>
            </div>
            {res && (
              <div className={`verify ${res.valid ? 'ok' : 'bad'}`}>
                <Icon name={res.valid ? 'check' : 'alert'} size={16}/>
                <div>
                  <b>{res.valid ? 'Certificado íntegro' : 'Certificado inválido'}</b>
                  <span>{res.detail}</span>
                  <span className="mono">hash recalculado {res.recomputed.slice(0, 24)}… {res.hashMatch ? '= assinado' : '≠ assinado'}</span>
                </div>
              </div>
            )}
          </Section>
        </div>

        <div className="sheet-figure">
          <CarcassFigure regions={regions} photo={photoFor(info.images, c.image)} labels/>
          <span className="label">Regiões inspecionadas · cobertura de gordura por pose</span>
        </div>
      </div>
    </section>
  )
}

function Section({n, title, children}: {n: string; title: string; children: ReactNode}) {
  return (
    <div className="sheet-section">
      <div className="sheet-section-head">
        <span className="mono">{n}</span>
        <h3>{title}</h3>
      </div>
      <div className="sheet-section-body">{children}</div>
    </div>
  )
}

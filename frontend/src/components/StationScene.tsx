import {useEffect, useRef, useState} from 'react'
import {Snapshot, SystemInfo} from '../lib/api'
import {CARCASS_DETAILS, CARCASS_PATH, FIG_LEN, FIG_TOP, fracToY, halfWidthAt} from '../lib/shape'
import {classColor, classInk} from '../lib/grades'
import {PAD, Photo, photoEdgeAt, photoFor} from '../lib/photos'

const H = 2050
const Y = (z: number) => H - z
const PITCH = 720
const CX = 1000
const rad = Math.PI / 180

interface Item {
  id: string
  k: number
  kind: 'current' | 'queue' | 'done'
  cls?: number
  image?: string
}

// Posição da foto no espaço da cena (mm): altura do corpo = comprimento da carcaça.
function photoBox(p: Photo, cx: number, hookY: number, len: number) {
  const k = len / (p.info.h / 1.06)
  const w = p.info.w * k, h = p.info.h * k
  return {x: cx - w / 2, y: hookY - PAD * p.info.h * k, w, h, k}
}

// Vista lateral esquemática da estação, em milímetros, desenhada a partir da
// mesma geometria usada pela cinemática no backend.
export function StationScene({snap, info}: {snap: Snapshot; info: SystemInfo}) {
  const g = info.geometry
  const s = g.carcassLen / FIG_LEN
  const hookZ = g.railZ - g.hookDrop
  const transport = snap.phase === 'transport'
  const rp = transport ? snap.railPhase : 0

  const items: Item[] = []
  snap.recent?.slice(0, 2).forEach((c, j) => items.push({id: c.id, cls: c.class, image: c.image, kind: 'done', k: transport ? -j - rp : -(j + 1)}))
  if (snap.current) items.push({id: snap.current.id, kind: 'current', k: 0, cls: snap.current.result?.class, image: snap.current.image})
  snap.queue?.slice(0, 4).forEach((c, i) => items.push({id: c.id, kind: 'queue', image: c.image, k: i + 1 - rp}))

  // Braço: juntas J2, J3 no plano; J5 mantém o eixo óptico horizontal.
  const j = snap.robot.joints
  const a = j[1] * rad, b = j[2] * rad
  const S = {x: 0, y: Y(g.shoulderZ)}
  const E = {x: S.x + g.l2 * Math.cos(a), y: S.y - g.l2 * Math.sin(a)}
  const W = {x: E.x + g.l3 * Math.cos(a + b), y: E.y - g.l3 * Math.sin(a + b)}
  const T = {x: W.x + g.lw, y: W.y}
  const lens = {x: T.x + 46, y: T.y}

  const curPhoto = photoFor(info.images, snap.current?.image)
  const curBox = curPhoto ? photoBox(curPhoto, CX, Y(hookZ), g.carcassLen) : null
  const lensZ = H - lens.y
  const figY = FIG_TOP + ((hookZ - lensZ) / g.carcassLen) * FIG_LEN
  const onCarcass = figY > FIG_TOP + 20 && figY < FIG_TOP + FIG_LEN - 10
  const surfX = curPhoto && curBox
    ? curBox.x + photoEdgeAt(curPhoto.info, (lens.y - curBox.y) / curBox.k) * curBox.k
    : CX - halfWidthAt(Math.min(Math.max(figY, 60), 490)) * s
  const dist = surfX - lens.x
  const spread = Math.max(40, dist * 0.28)

  const capturing = !!snap.current?.poses.some(p => p.status === 'capturing')
  const globalStage = snap.current?.stages.find(st => st.id === 'global')?.status === 'running'

  const flash = useFlash(snap.robot.captureSeq)

  const current = snap.current
  return (
    <svg className="scene" viewBox="-430 60 2980 2080" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="floor-hatch" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="40" className="hatch"/>
        </pattern>
        <linearGradient id="cone" x1="0" x2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity="0.35"/>
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0.06"/>
        </linearGradient>
      </defs>

      {/* régua de altura */}
      <g className="scene-ruler">
        {[0, 500, 1000, 1500, 2000].map(z => (
          <g key={z}>
            <line x1={-400} x2={-370} y1={Y(z)} y2={Y(z)}/>
            <text x={-360} y={Y(z) + 12}>{z}</text>
          </g>
        ))}
        <line x1={-400} x2={-400} y1={Y(0)} y2={Y(2000)}/>
      </g>

      {/* piso */}
      <rect x={-430} y={Y(0)} width={3560} height={60} fill="url(#floor-hatch)"/>
      <line x1={-430} x2={3130} y1={Y(0)} y2={Y(0)} className="scene-floor"/>

      {/* trilho */}
      <line x1={-430} x2={3130} y1={Y(g.railZ) - 10} y2={Y(g.railZ) - 10} className="scene-rail"/>
      <line x1={-430} x2={3130} y1={Y(g.railZ) + 10} y2={Y(g.railZ) + 10} className="scene-rail"/>
      <text x={2520} y={Y(g.railZ) - 34} className="scene-caption" textAnchor="end">TRILHO · SENTIDO ←</text>

      {/* moldura da estação */}
      <rect x={CX - 210} y={Y(g.railZ + 70)} width={420} height={g.carcassLen + 250} rx={24} className="scene-station"/>
      <text x={CX} y={Y(g.railZ + 70) + g.carcassLen + 310} textAnchor="middle" className="scene-caption">ESTAÇÃO DE INSPEÇÃO</text>

      {items.filter(it => it.k > -1.4 && it.k < 2.6).map(it => {
        const cx = CX + it.k * PITCH
        const cls = it.kind === 'done' ? 'done' : it.kind === 'current' ? 'current' : 'queue'
        return (
          <g key={it.id} className={`scene-carcass ${cls}`}>
            <line x1={cx} x2={cx} y1={Y(g.railZ)} y2={Y(hookZ) - 20} className="scene-hook"/>
            <rect x={cx - 34} y={Y(g.railZ) - 22} width={68} height={30} rx={6} className="scene-trolley"/>
            {(() => {
              const p = photoFor(info.images, it.image)
              if (p) {
                const b = photoBox(p, cx, Y(hookZ), g.carcassLen)
                return <image href={p.sil} x={b.x} y={b.y} width={b.w} height={b.h} preserveAspectRatio="none" className="sc-photo"/>
              }
              return (
                <g transform={`translate(${cx - 100 * s} ${Y(hookZ) - FIG_TOP * s}) scale(${s})`}>
                  <path d={CARCASS_PATH} className="sc-body" style={it.kind === 'done' && it.cls ? {stroke: classColor(it.cls)} : undefined}/>
                  {it.kind === 'current' && CARCASS_DETAILS.map((d, i) => <path key={i} d={d} className="sc-detail"/>)}
                </g>
              )
            })()}
            <text x={cx} y={Y(hookZ - g.carcassLen) + 90} textAnchor="middle" className="scene-id">{it.id.slice(-9)}</text>
            {it.kind === 'done' && it.cls ? (
              <g transform={`translate(${cx - 34} ${Y(hookZ - g.carcassLen) + 120})`}>
                <rect width={68} height={56} rx={8} fill={classColor(it.cls)}/>
                <text x={34} y={42} textAnchor="middle" className="scene-cls" style={{fill: classInk(it.cls)}}>{it.cls}</text>
              </g>
            ) : null}
          </g>
        )
      })}

      {/* marcadores de pose na carcaça em inspeção */}
      {current && info.geometry.regions.map((r, i) => {
        const fy = fracToY(r.frac)
        const pr = curPhoto?.info.regions[i]
        const x = pr && curBox ? curBox.x + (pr.cx - pr.halfW) * curBox.k : CX - halfWidthAt(fy) * s
        const y = pr && curBox ? curBox.y + pr.cy * curBox.k : Y(hookZ) + (fy - FIG_TOP) * s
        const st = current.poses[i]?.status ?? 'pending'
        return (
          <g key={r.id} className={`scene-pose ${st}`}>
            <line x1={x} x2={CX + 150} y1={y} y2={y} className="scene-pose-line"/>
            <circle cx={x} cy={y} r={20}/>
            <text x={CX + 170} y={y + 12} className="scene-pose-label">P{i + 1}</text>
          </g>
        )
      })}

      {/* campo de visão do cabeçote */}
      {current && onCarcass && dist > 0 && (
        <g className={`scene-fov${capturing || globalStage ? ' live' : ''}${flash ? ' flash' : ''}${snap.robot.moving ? ' moving' : ''}`}>
          <polygon points={`${lens.x},${lens.y} ${surfX},${lens.y - spread} ${surfX},${lens.y + spread}`}/>
          <line x1={lens.x} y1={lens.y} x2={surfX} y2={lens.y} className="fov-axis"/>
          <line x1={surfX} x2={surfX} y1={lens.y - spread} y2={lens.y + spread} className="fov-hit"/>
          <text x={(lens.x + surfX) / 2} y={lens.y - spread * 0.55 - 14} textAnchor="middle" className="scene-dim">d {Math.round(dist)} mm</text>
        </g>
      )}

      {/* manipulador */}
      <g className="scene-robot">
        <rect x={-120} y={Y(g.pedestalZ)} width={240} height={g.pedestalZ} rx={10} className="rb-pedestal"/>
        <rect x={-95} y={Y(g.shoulderZ) + 40} width={190} height={g.shoulderZ - g.pedestalZ - 40} rx={14} className="rb-base"/>
        <Link a={S} b={E} w={96}/>
        <Link a={E} b={W} w={78}/>
        <Link a={W} b={T} w={58}/>
        <circle cx={S.x} cy={S.y} r={66} className="rb-hub"/>
        <circle cx={E.x} cy={E.y} r={54} className="rb-hub"/>
        <circle cx={W.x} cy={W.y} r={40} className="rb-hub"/>
        <g transform={`translate(${T.x - 20} ${T.y - 52})`}>
          <rect width={86} height={104} rx={10} className="rb-head"/>
          <rect x={80} y={30} width={18} height={44} rx={4} className="rb-lens"/>
        </g>
        <text x={S.x - 150} y={S.y + 14} className="scene-joint">J2</text>
        <text x={E.x + 64} y={E.y - 40} className="scene-joint">J3</text>
        <text x={W.x - 20} y={W.y + 96} className="scene-joint">J5</text>
        <text x={0} y={Y(0) - 40} textAnchor="middle" className="scene-caption">MANIPULADOR 6 EIXOS</text>
      </g>

      {/* cota base → superfície */}
      <g className="scene-dimline">
        <line x1={0} x2={g.carcassX} y1={Y(180)} y2={Y(180)}/>
        <line x1={0} x2={0} y1={Y(150)} y2={Y(210)}/>
        <line x1={g.carcassX} x2={g.carcassX} y1={Y(150)} y2={Y(210)}/>
        <text x={g.carcassX / 2} y={Y(180) - 18} textAnchor="middle" className="scene-dim">{g.carcassX} mm</text>
      </g>
    </svg>
  )
}

function Link({a, b, w}: {a: {x: number; y: number}; b: {x: number; y: number}; w: number}) {
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={w + 6} className="rb-link-edge" strokeLinecap="round"/>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={w} className="rb-link" strokeLinecap="round"/>
    </g>
  )
}

// Liga um pulso visual curto a cada nova captura do cabeçote.
function useFlash(seq: number) {
  const [on, setOn] = useState(false)
  const last = useRef(seq)
  useEffect(() => {
    if (seq === last.current) return
    last.current = seq
    setOn(true)
    const t = setTimeout(() => setOn(false), 450)
    return () => clearTimeout(t)
  }, [seq])
  return on
}

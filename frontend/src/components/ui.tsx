import {ReactNode} from 'react'
import {classColor, classInk, CLASS_LABELS} from '../lib/grades'

export function Panel({title, tabs, active, onTab, right, children, className, bodyClass}: {
  title?: ReactNode
  tabs?: string[]
  active?: string
  onTab?: (t: string) => void
  right?: ReactNode
  children: ReactNode
  className?: string
  bodyClass?: string
}) {
  return (
    <section className={`panel ${className ?? ''}`}>
      {(title || tabs || right) && (
        <header className="panel-head">
          {title && <h2 className="label">{title}</h2>}
          {tabs && (
            <nav className="tabs">
              {tabs.map(t => (
                <button key={t} className={`tab${t === active ? ' on' : ''}`} onClick={() => onTab?.(t)}>{t}</button>
              ))}
            </nav>
          )}
          <div className="panel-right">{right}</div>
        </header>
      )}
      <div className={`panel-body ${bodyClass ?? ''}`}>{children}</div>
    </section>
  )
}

export function ClassBadge({k, size = 'md', label = false}: {k: number; size?: 'sm' | 'md' | 'lg' | 'xl'; label?: boolean}) {
  if (!k) return <span className={`cls-badge ${size} empty`}>–</span>
  return (
    <span className={`cls-badge ${size}`} style={{background: classColor(k), color: classInk(k)}} title={CLASS_LABELS[k - 1]}>
      {k}{label && <em>{CLASS_LABELS[k - 1]}</em>}
    </span>
  )
}

export function Chip({children, tone, title}: {children: ReactNode; tone?: 'ok' | 'warn' | 'danger' | 'info' | 'mute'; title?: string}) {
  return <span className={`chip ${tone ?? ''}`} title={title}>{children}</span>
}

export function Dot({tone}: {tone: 'ok' | 'warn' | 'danger' | 'mute' | 'info'}) {
  return <span className={`dot ${tone}`}/>
}

export function Stat({label, value, unit, sub, tone}: {label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'warn' | 'danger' | 'ok'}) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <span className="label">{label}</span>
      <span className="stat-value">{value}{unit && <small>{unit}</small>}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  )
}

export function KV({k, v, mono = true, wide}: {k: ReactNode; v: ReactNode; mono?: boolean; wide?: boolean}) {
  return (
    <div className={`kv${wide ? ' wide' : ''}`}>
      <span className="kv-k">{k}</span>
      <span className={`kv-v${mono ? ' mono' : ''}`}>{v}</span>
    </div>
  )
}

export function Empty({children}: {children: ReactNode}) {
  return <div className="empty">{children}</div>
}

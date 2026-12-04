import {CSSProperties, ReactNode} from 'react'
import {Route, useStore} from '../lib/store'
import {api} from '../lib/api'
import {clock, date, num} from '../lib/format'
import {Icon} from './Icon'
import {useTheme} from '../lib/theme'
import markLight from '../assets/brand/espectra-mark-light.svg'
import markDark from '../assets/brand/espectra-mark-dark.svg'

const NAV: {id: Route; label: string}[] = [
  {id: 'operacao', label: 'Operação'},
  {id: 'inspecao', label: 'Inspeção'},
  {id: 'certificados', label: 'Certificados'},
  {id: 'historico', label: 'Histórico'},
  {id: 'sistema', label: 'Sistema'},
]

const TITLES: Record<Route, string> = {
  operacao: 'Operação ao vivo',
  inspecao: 'Inspeção multi-vista',
  certificados: 'Certificados de qualidade',
  historico: 'Histórico do turno',
  sistema: 'Sistema e instrumentação',
}

export function Shell({children}: {children: ReactNode}) {
  const {route, go, snap} = useStore()
  const st = snap?.station
  const speeds = [1, 2, 4]
  const [theme, toggleTheme] = useTheme()

  return (
    <div className="shell">
      <header className="topbar" style={{'--wails-draggable': 'drag'} as CSSProperties}>
        <div className="brand">
          <Logo theme={theme}/>
          <div className="brand-text">
            <b>ESPECTRA</b>
            <span>fusão espectral multi-vista</span>
          </div>
        </div>
        <div className="topbar-title">
          <span className="label">{TITLES[route]}</span>
          {snap?.running && <span className="live-dot"/>}
        </div>
        <div className="topbar-station mono">
          {st ? <>{st.name.toUpperCase()} · {st.profile.label.toUpperCase()} · {st.shift.toUpperCase()} · {date(snap!.now)} {clock(snap!.now)}</> : '—'}
        </div>
        <div className="topbar-controls" style={{'--wails-draggable': 'no-drag'} as CSSProperties}>
          <div className="seg" role="group" aria-label="Velocidade da simulação">
            {speeds.map(v => (
              <button key={v} className={snap?.speed === v ? 'on' : ''} onClick={() => api.setSpeed(v)}>{v}×</button>
            ))}
          </div>
          <button className={`btn ${snap?.running ? '' : 'primary'}`} onClick={() => api.setRunning(!snap?.running)}>
            <Icon name={snap?.running ? 'pause' : 'play'} size={14}/>
            {snap?.running ? 'Pausar' : 'Retomar'}
          </button>
        </div>
      </header>

      <nav className="sidebar">
        {NAV.map(n => (
          <button key={n.id} className={`side-btn${route === n.id ? ' on' : ''}`} onClick={() => go(n.id)} title={n.label}>
            <Icon name={n.id} size={20}/>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>

      <main className="main">{children}</main>

      <footer className="statusbar mono">
        <span className="sb-item">[{route.toUpperCase()}]</span>
        <span className="sb-spacer"/>
        {snap && (
          <>
            <span className="sb-item">MODELO {snap.station.model.toUpperCase()}</span>
            <span className="sb-item">CHAVE {snap.station.keyId}</span>
            <span className="sb-item">{num(snap.kpis.classified, 0)} CLASSIFICADAS</span>
            <span className="sb-item">
              <span className={`dot ${snap.running ? 'ok' : 'warn'}`}/> {snap.running ? 'AUTO' : 'PAUSADO'}
            </span>
          </>
        )}
        <button className="sb-item theme-btn" onClick={toggleTheme} title="Alternar tema">
          <Icon name={theme === 'dark' ? 'moon' : 'sun'} size={12}/> {theme === 'dark' ? 'ESCURO' : 'CLARO'}
        </button>
      </footer>
    </div>
  )
}

function Logo({theme}: {theme: string}) {
  return <img className="logo" src={theme === 'light' ? markLight : markDark} alt="" width={30} height={30}/>
}

import {useEffect, useRef, useState} from 'react'
import {LogEntry} from '../lib/api'
import {clock} from '../lib/format'
import {useStore} from '../lib/store'

const FILTERS: Record<string, (e: LogEntry) => boolean> = {
  LOG: () => true,
  IA: e => e.level === 'IA',
  ALERTAS: e => e.level === 'ALERTA',
  QC: e => e.level === 'QC',
}

export function LogConsole({filter}: {filter: string}) {
  const {logs, go} = useStore()
  const ref = useRef<HTMLDivElement>(null)
  const [stick, setStick] = useState(true)
  const rows = logs.filter(FILTERS[filter] ?? FILTERS.LOG).slice(-160)

  useEffect(() => {
    const el = ref.current
    if (el && stick) el.scrollTop = el.scrollHeight
  }, [rows.length, stick])

  return (
    <div className="log" ref={ref} onScroll={e => {
      const el = e.currentTarget
      setStick(el.scrollHeight - el.scrollTop - el.clientHeight < 24)
    }}>
      {rows.map((e, i) => (
        <div key={`${e.ts}-${i}`} className={`log-row lv-${e.level}`}>
          <span className="log-ts">[{clock(e.ts)}]</span>
          <span className="log-lv">[{e.level}]</span>
          <span className="log-src">{e.source}</span>
          <span className="log-msg">
            {e.message}
            {e.ref && <button className="log-ref" onClick={() => go('inspecao', e.ref)}>{e.ref}</button>}
          </span>
        </div>
      ))}
    </div>
  )
}

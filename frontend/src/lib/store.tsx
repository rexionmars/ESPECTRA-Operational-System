import {createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState} from 'react'
import {api, Carcass, LogEntry, Snapshot, SystemInfo} from './api'

export type Route = 'operacao' | 'inspecao' | 'certificados' | 'historico' | 'sistema'

interface Store {
  snap: Snapshot | null
  info: SystemInfo | null
  logs: LogEntry[]
  route: Route
  selectedId: string | null
  go: (r: Route, id?: string | null) => void
  select: (id: string | null) => void
}

const Ctx = createContext<Store | null>(null)
const LOG_CAP = 300

export function StoreProvider({children}: {children: ReactNode}) {
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [info, setInfo] = useState<SystemInfo | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [route, setRoute] = useState<Route>(() => (new URLSearchParams(location.search).get('route') as Route) || 'operacao')
  const [selectedId, setSelectedId] = useState<string | null>(() => new URLSearchParams(location.search).get('id'))

  useEffect(() => {
    api.systemInfo().then(setInfo)
    api.snapshot().then(setSnap)
    api.logs().then(setLogs)
    const offTick = api.onTick(setSnap)
    const offLog = api.onLog(e => setLogs(l => {
      const next = l.length >= LOG_CAP ? l.slice(l.length - LOG_CAP + 1) : l.slice()
      next.push(e)
      return next
    }))
    return () => {
      offTick()
      offLog()
    }
  }, [])

  const go = useCallback((r: Route, id?: string | null) => {
    if (id !== undefined) setSelectedId(id)
    setRoute(r)
  }, [])

  return (
    <Ctx.Provider value={{snap, info, logs, route, selectedId, go, select: setSelectedId}}>
      {children}
    </Ctx.Provider>
  )
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider ausente')
  return s
}

// Carcaças concluídas são imutáveis: ficam em cache. A carcaça em inspeção
// vem do snapshot ao vivo.
const cache = new Map<string, Carcass>()

export function useCarcass(id: string | null): Carcass | null {
  const {snap} = useStore()
  const live = snap?.current && snap.current.id === id ? snap.current : null
  const [loaded, setLoaded] = useState<Carcass | null>(id ? cache.get(id) ?? null : null)
  const wasLive = useRef(false)

  useEffect(() => {
    if (!id) {
      setLoaded(null)
      return
    }
    if (live) {
      wasLive.current = true
      return
    }
    const hit = cache.get(id)
    if (hit && !wasLive.current) {
      setLoaded(hit)
      return
    }
    wasLive.current = false
    let alive = true
    api.carcass(id).then(c => {
      if (!alive || !c) return
      if (c.status === 'classified' || c.status === 'review') cache.set(id, c)
      setLoaded(c)
    })
    return () => {
      alive = false
    }
  }, [id, !!live])

  return live ?? (loaded && loaded.id === id ? loaded : null)
}

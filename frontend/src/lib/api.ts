// Ponte única com o backend Go. As telas não importam wailsjs diretamente,
// o que facilita trocar o simulador pelo sistema real sem tocar na UI.
import * as App from '../../wailsjs/go/main/App'
import {EventsOn} from '../../wailsjs/runtime/runtime'
import {domain} from '../../wailsjs/go/models'

export type Snapshot = domain.Snapshot
export type Carcass = domain.Carcass
export type CarcassSummary = domain.CarcassSummary
export type Certificate = domain.Certificate
export type LogEntry = domain.LogEntry
export type SystemInfo = domain.SystemInfo
export type RegionFeatures = domain.RegionFeatures
export type VerifyResult = domain.VerifyResult
export type Stage = domain.Stage
export type Pose = domain.Pose

export const api = {
  snapshot: () => App.GetSnapshot(),
  carcass: (id: string) => App.GetCarcass(id),
  history: () => App.GetHistory(),
  logs: () => App.GetLogs(),
  systemInfo: () => App.GetSystemInfo(),
  activeModel: () => App.GetActiveModel(),
  setRunning: (v: boolean) => App.SetRunning(v),
  setSpeed: (v: number) => App.SetSpeed(v),
  setSpecies: (s: string) => App.SetSpecies(s),
  setModel: (id: string) => App.SetModel(id),
  verify: (c: Certificate) => App.VerifyCertificate(domain.Certificate.createFrom(c)),
  onTick: (fn: (s: Snapshot) => void) => EventsOn('sim:tick', fn),
  onLog: (fn: (e: LogEntry) => void) => EventsOn('sim:log', fn),
}

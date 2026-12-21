import type { Row } from './types.ts'

const hour = 3600000
export function hourly({history, override}: Pick<Row, 'history' | 'override'>, now:number) {
  const start = now - 24 * hour
  const bins = Array.from({length:24}, (_, i) => ({
    from:start + i * hour, to:start + (i+1) * hour, up:0, degraded:0, down:0,
  }))
  for (const s of history) {
    if (s.at < start || s.at > now || (override && s.at >= override.since)) continue
    const bin = bins[Math.min(23, Math.floor((s.at - start) / hour))]
    if (s.degraded) bin.degraded++
    else if (s.up) bin.up++
    else bin.down++
  }
  return bins.map(bin => {
    const stopped = override && (override.since < bin.to || (bin.to === now && override.since === now))
    const state = stopped ? (override?.kind==='blocked'?'公告封鎖':'公告停機') : bin.down ? (bin.up || bin.degraded ? '部分異常' : '異常') : bin.degraded ? '降級' : bin.up ? '正常' : '無資料'
    return {...bin, state}
  })
}

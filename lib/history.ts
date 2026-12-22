import type { Row } from './types.ts'

const hour = 3600000
function hours(now:number){
  const start = now - 24 * hour
  return Array.from({length:24}, (_, i) => ({
    from:start + i * hour, to:start + (i+1) * hour, up:0, degraded:0, down:0,
  }))
}
export function hourly({history, override}: Pick<Row, 'history' | 'override'>, now:number) {
  const start=now-24*hour
  const bins=hours(now)
  for (const s of history) {
    if (s.at < start || s.at > now || (override && s.at >= override.since)) continue
    const bin = bins[Math.min(23, Math.floor((s.at - start) / hour))]
    if (s.degraded) bin.degraded++
    else if (s.up) bin.up++
    else bin.down++
  }
  return states(bins,override,now)
}

export function hourlyTotals({override}:Pick<Row,"override">,now:number,totals:{slot:number;healthy:number;degraded:number;down:number}[]){
  const bins=hours(now)
  for(const item of totals){
    Object.assign(bins[item.slot],{up:item.healthy,degraded:item.degraded,down:item.down})
  }
  return states(bins,override,now)
}

type Bin={from:number;to:number;up:number;degraded:number;down:number}
export function daily({override}:Pick<Row,'override'>,now:number,archive:{day:number;healthy:number;degraded:number;down:number}[]){
  const day=24*hour
  const first=Math.floor((now+8*hour)/day)-29
  const bins=Array.from({length:30},(_,i)=>{
    const from=(first+i)*day-8*hour
    return {from,to:Math.min(now,from+day),up:0,degraded:0,down:0}
  })
  for(const item of archive){
    const bin=bins[item.day-first]
    if(bin) Object.assign(bin,{up:item.healthy,degraded:item.degraded,down:item.down})
  }
  return states(bins,override,now,.01)
}

// Isolated failures within a day's tolerance keep its bar color. Counts stay exact.
function states(bins:Bin[],override:Row['override'],now:number,tolerance=0){
  return bins.map(bin => {
    const total=bin.up+bin.degraded+bin.down
    // Long check intervals leave few checks per day, so still forgive a single one.
    const allowed=tolerance && total>=20 ? Math.max(1,total*tolerance) : total*tolerance
    const degraded=bin.down+bin.degraded>allowed
    const down=bin.down>allowed || (degraded && bin.down>0 && bin.degraded<=allowed)
    const stopped = override && (override.since < bin.to || (bin.to === now && override.since === now))
    const state = stopped ? (override?.kind==='blocked'?'公告封鎖':'公告停機') : down ? (bin.up || bin.degraded ? '部分異常' : '異常') : degraded ? '降級' : bin.up ? '正常' : '無資料'
    return {...bin, state}
  })
}

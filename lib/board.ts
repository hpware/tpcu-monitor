import {arranged,hidden} from './placement.ts'
import {dailyCounts,enabled,notices,snapshot,db} from './store.ts'
import type {hourlyTotals} from './history.ts'

export function boardData(){
  const rows=snapshot(arranged().filter(s=>enabled(s.id)&&s.group!==hidden),true)
  const now=Date.now()
  const start=now-86400000
  const counts=db().prepare(`
    SELECT min(23,CAST((at-?)/3600000 AS INTEGER)) AS slot,sum(up=1) AS healthy,sum(up=2) AS degraded,sum(up=0) AS down
    FROM samples WHERE id=? AND at>=? AND at<=? GROUP BY slot
  `)
  const visible=new Set(rows.map(r=>r.id))
  return {
    now,alerts:notices().filter(n=>n.serviceId&&visible.has(n.serviceId)),
    rows:rows.map(({history,...row})=>{
      const end=Math.min(now,(row.override?.since??Infinity)-1)
      const totals=counts.all(start,row.id,start,end).map(item=>({...item})) as Parameters<typeof hourlyTotals>[2]
      return {...row,last:history.at(-1),hours:totals,days:dailyCounts(row.id,now)}
    })
  }
}
export type BoardData=ReturnType<typeof boardData>

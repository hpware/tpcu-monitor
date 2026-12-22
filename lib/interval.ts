import type {Locale} from './i18n.ts'

// Capped at 30 minutes so every hourly bar still holds a check.
export const intervals=[1,3,5,10,15,30] as const
export const defaultInterval=5
export function isInterval(value:unknown):value is number{
  return intervals.some(v=>v===value)
}

// Two missed rounds plus a minute of slack mean the results are out of date.
export const staleMinutes=(minutes:number)=>minutes*2+1
export const staleAfter=(minutes:number)=>staleMinutes(minutes)*60000

export function every(locale:Locale,minutes:number){
  if(locale==='en') return minutes===1?'every minute':`every ${minutes} minutes`
  if(locale==='vi') return minutes===1?'mỗi phút':`mỗi ${minutes} phút`
  return minutes===1?'每分鐘':`每 ${minutes} 分鐘`
}

// Wake at the next due time, checking for new settings and devices at least every 10 seconds.
export function nextWake(services:{id:string}[],attempted:Map<string,number>,now:number,minutes:number){
  const next=services.map(s=>(attempted.get(s.id)??Infinity)+minutes*60000-now)
  return Math.max(1000,Math.min(10000,...next))
}

// Services never attempted, such as new devices, are due immediately.
export function due<T extends {id:string}>(services:T[],attempted:Map<string,number>,now:number,minutes:number){
  return services.filter(s=>now-(attempted.get(s.id)??-Infinity)>=minutes*60000)
}

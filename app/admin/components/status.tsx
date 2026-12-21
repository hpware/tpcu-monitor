import {Badge} from './ui/badge'
import {cn} from '../lib/utils'

export const states=['異常','降級','未知','公告停機','公告封鎖','正常','已停用'] as const
export const tone:Record<string,{badge:string;dot:string}>={
  異常:{badge:'border-red-200 bg-red-50 text-red-700',dot:'bg-red-500'},
  降級:{badge:'border-amber-200 bg-amber-50 text-amber-800',dot:'bg-amber-500'},
  未知:{badge:'border-slate-200 bg-slate-100 text-slate-600',dot:'bg-slate-400'},
  公告停機:{badge:'border-violet-200 bg-violet-50 text-violet-700',dot:'bg-violet-500'},
  公告封鎖:{badge:'border-orange-200 bg-orange-50 text-orange-800',dot:'bg-orange-500'},
  正常:{badge:'border-emerald-200 bg-emerald-50 text-emerald-700',dot:'bg-emerald-500'},
  已停用:{badge:'border-zinc-200 bg-zinc-100 text-zinc-500',dot:'bg-zinc-300'},
}
export function Status({state,className}:{state:string;className?:string}){
  return <Badge variant="outline" className={cn('w-[4.75rem] rounded-md',tone[state]?.badge,className)}>{state}</Badge>
}

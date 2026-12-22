import {authorized} from '../../../../lib/session.ts'
import {isInterval} from '../../../../lib/interval.ts'
import {setCheckInterval} from '../../../../lib/store.ts'

export async function PUT(req:Request){
  if(!authorized(req)) return new Response(null,{status:401})
  const body=await req.json().catch(()=>null)
  if(!isInterval(body?.minutes)) return new Response(null,{status:400})
  setCheckInterval(body.minutes)
  return new Response(null,{status:204})
}

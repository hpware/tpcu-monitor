import {isIP} from 'node:net'
import {authorized} from '../../../../lib/session.ts'
import {db} from '../../../../lib/store.ts'

export async function POST(req:Request){
  if(!authorized(req)) return new Response(null,{status:401})
  const body=await req.json().catch(()=>null)
  const {host,ip,time,action,reason,detail}=body??{}
  if(![host,ip,time,action,reason,detail].every(s=>typeof s==='string' && s.trim() && s.length<=500 && !/[\x00-\x09\x0b-\x1f]/.test(s))
    || !isIP(ip) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) || !Number.isFinite(Date.parse(time+'+08:00')))
    return new Response(null,{status:400})
  db().prepare('INSERT INTO notices(host,ip,time,action,reason,detail) VALUES (?,?,?,?,?,?)')
    .run(host,ip,time,action,reason,detail)
  return new Response(null,{status:201})
}
export async function DELETE(req:Request){
  if(!authorized(req)) return new Response(null,{status:401})
  const body=await req.json().catch(()=>null)
  if(!Number.isSafeInteger(body?.id)) return new Response(null,{status:400})
  db().prepare('DELETE FROM notices WHERE id=?').run(body.id)
  return new Response(null,{status:204})
}

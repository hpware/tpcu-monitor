import {isIP} from 'node:net'
import {authorized} from '../../../../lib/session.ts'
import {db} from '../../../../lib/store.ts'
import {services} from '../../../../lib/services.ts'

const result=(status:number)=>new Response(null,{status})
const validService=(id:unknown)=>services.some(s=>s.id===id)

export async function POST(req:Request){
  if(!authorized(req)) return result(401)
  const body=await req.json().catch(()=>null)
  const {serviceId,host,ip,time,action,reason,detail}=body??{}
  if(!validService(serviceId)) return result(400)
  const fields=[host,ip,time,action,reason,detail]
  const marker=fields.every(s=>s===undefined)
  if(!marker && (!fields.every(s=>typeof s==='string' && s.trim() && s.length<=500 && !/[\x00-\x09\x0b-\x1f]/.test(s))
    || !isIP(ip) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time) || !Number.isFinite(Date.parse(time+'+08:00'))))
    return result(400)
  const now=new Date(Date.now()+8*3600000).toISOString().slice(0,16)
  const values=marker?['','',now,'','','']:fields
  const saved=db().prepare('INSERT INTO notices(serviceId,host,ip,time,action,reason,detail) VALUES (?,?,?,?,?,?,?) ON CONFLICT(serviceId) DO NOTHING')
    .run(serviceId,...values)
  return result(saved.changes?201:409)
}

export async function PUT(req:Request){
  if(!authorized(req)) return result(401)
  const {id,serviceId}=await req.json().catch(()=>null)??{}
  if(!Number.isSafeInteger(id)||!validService(serviceId)) return result(400)
  const saved=db().prepare('UPDATE OR IGNORE notices SET serviceId=? WHERE id=? AND serviceId IS NULL').run(serviceId,id)
  return result(saved.changes?204:409)
}

export async function DELETE(req:Request){
  if(!authorized(req)) return result(401)
  const body=await req.json().catch(()=>null)
  if(!Number.isSafeInteger(body?.id)) return result(400)
  db().prepare('DELETE FROM notices WHERE id=?').run(body.id)
  return result(204)
}

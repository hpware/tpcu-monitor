import {authorized} from '../../../../lib/session.ts'
import {db} from '../../../../lib/store.ts'
import {validLayout} from '../../../../lib/placement.ts'

export async function PUT(req:Request){
  if(!authorized(req)) return new Response(null,{status:401})
  const {revision,sections}=await req.json().catch(()=>null)??{}
  if(!Number.isSafeInteger(revision)||revision<0||!validLayout(sections)) return new Response(null,{status:400})
  const data=JSON.stringify(sections.map(({name,ids,icon})=>({name,ids,icon})))
  const saved=revision===0
    ? db().prepare('INSERT OR IGNORE INTO placement VALUES(1,1,?)').run(data)
    : db().prepare('UPDATE placement SET layout=?,revision=revision+1 WHERE id=1 AND revision=?').run(data,revision)
  return new Response(null,{status:saved.changes?204:409})
}

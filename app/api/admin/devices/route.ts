import {authorized} from '../../../../lib/session.ts'
import {db} from '../../../../lib/store.ts'
import {catalog,deviceUrl} from '../../../../lib/devices.ts'
import {placement} from '../../../../lib/placement.ts'

export async function POST(req:Request){
  if(!authorized(req)) return new Response(null,{status:401})
  const body=await req.json().catch(()=>null)
  const name=typeof body?.name==='string'?body.name.trim():''
  const url=typeof body?.url==='string'?deviceUrl(body.url):null
  if(!name||name.length>80||!url) return new Response(null,{status:400})
  const sql=db()
  sql.exec('BEGIN IMMEDIATE')
  try{
    const {revision,sections}=placement()
    const section=sections.find(s=>s.name===body.group)
    if(!section) return new Response(null,{status:400})
    if(catalog().some(s=>s.name===name||new URL(s.url).href===url.href)) return new Response(null,{status:409})
    const {lastInsertRowid}=sql.prepare('INSERT INTO devices(name,url,category) VALUES(?,?,?)').run(name,url.href,section.name)
    const id='device-'+lastInsertRowid
    section.ids.push(id)
    sql.prepare('INSERT OR REPLACE INTO placement VALUES(1,?,?)').run(revision+1,JSON.stringify(sections))
    sql.exec('COMMIT')
    return Response.json({id},{status:201})
  }finally{
    if(sql.isTransaction) sql.exec('ROLLBACK')
  }
}

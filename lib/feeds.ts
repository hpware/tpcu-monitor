import {every,staleAfter} from './interval.ts'
import {checkInterval,enabled,snapshot,notices} from './store.ts'
import {catalog} from './devices.ts'
import {origin} from './session.ts'
import {title,disclaimer as template} from './site.ts'

// Preserve the numeric IDs used by subscribers before migration.
const ids=['71','proxy2','77','siw','tnd','newmoodle','sw','liveabc','easytest','mail','mg','mx','cwt','liberis','ivideo','nmt','cld','pd','libwebpac','speedtest','www','cc','aao','sao','lis']
const componentIds=[2,5,6,3,4,10,1,11,12,7,8,9,13,15,14,16,17,18,19,20]
const groups=[2,2,2,2,2,3,1,3,3,4,4,4,3,3,3,5,5,5,3,5]
const groupNames=['新校務系統','舊校務系統','學習服務','信箱','雜項','校園網站']

export function feeds(){
  const url=origin() || 'http://127.0.0.1:'+(process.env.TPCU_PORT || '43178')
  const rows=snapshot(catalog().filter(s=>enabled(s.id)),true)
  const now=Date.now()
  const minutes=checkInterval()
  const disclaimer=template.replace('{every}',every('zh-TW',minutes))
  const updatedAt=new Date(Math.max(0,...rows.flatMap(r=>[r.override?.since??0,r.history[0]?.at??0]))).toISOString()
  const monitors=rows.map(r=>{
    const last=r.history[0]
    const status=r.override?'error':!last || now-last.at>staleAfter(minutes)?'unknown':last.degraded?'degraded':last.up?'success':'error'
    return {id:r.id.startsWith('device-')?10000+Number(r.id.slice(7)):ids.indexOf(r.id)+1,name:r.name,description:r.override?.kind==='blocked'?'公告封鎖 · '+r.override.reason:r.override?.reason || last?.error || new URL(r.url).hostname,status}
  })
  const pageComponents=monitors.map(({id,name,description},order)=>({
    id:componentIds[id-1]??id,name,description,monitorId:id,order,groupId:groups[id-1]??6,groupOrder:groups[id-1]??6
  }))
  const pageComponentGroups=groupNames.map((name,i)=>({id:i+1,name}))
  const statusReports=rows.flatMap((r,i)=>{
    if(!r.override) return []
    const date=new Date(r.override.since).toISOString()
    const id=r.id==='newmoodle'?1:r.override.since
    return [{id,title:r.name+' · '+(r.override.kind==='blocked'?'公告封鎖 · ':'')+r.override.reason,updatedAt:date,status:'investigating',monitors:[monitors[i].id],
      pageComponents:[pageComponents[i].id],statusReportUpdates:[{id,status:'investigating',message:r.override.source,date,updatedAt:date}]}]
  }).concat(notices().flatMap(n=>{
    const index=rows.findIndex(r=>r.id===n.serviceId)
    if(index<0) return []
    const date=new Date(n.time+'+08:00').toISOString()
    const id=1000000+n.id
    return [{id,title:[rows[index].name,'學校已通報',n.host,n.ip,n.reason,n.action,n.detail].filter(Boolean).join(' · '),
      updatedAt:date,status:'investigating',monitors:[monitors[index].id],pageComponents:[pageComponents[index].id],
      statusReportUpdates:[{id,status:'investigating',message:url+'/#notice-'+n.id,date,updatedAt:date}]}]
  })).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
  const status=monitors.some(m=>m.status==='error')?'error':monitors.some(m=>m.status==='degraded')?'degraded':
    !monitors.length || monitors.some(m=>m.status==='unknown')?'unknown':'success'
  const json={title,description:disclaimer,status,updatedAt,monitors,pageComponents,pageComponentGroups,maintenances:[],statusReports}
  const page={name:title,url,updated_at:updatedAt}
  const incidents=statusReports.filter(r=>r.status!=='resolved').map(r=>({id:String(r.id),name:r.title,status:r.status,updated_at:r.updatedAt,
    incident_updates:r.statusReportUpdates.map(u=>({status:u.status,body:u.message,created_at:u.date}))}))
  const components=monitors.map(m=>({name:m.name,status:({error:'major_outage',degraded:'degraded_performance',success:'operational',unknown:'unknown'} as Record<string,string>)[m.status]}))
  const overall={
    error:{indicator:'major',description:'Major Outage'},degraded:{indicator:'minor',description:'Degraded Performance'},
    success:{indicator:'none',description:'All Systems Operational'},unknown:{indicator:'unknown',description:'Unknown'}
  }[status]
  return {json,summary:{page,status:overall,components,incidents,scheduled_maintenances:[]}}
}

function escapeXml(s:string){
  return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
export function xml(data:ReturnType<typeof feeds>,atom:boolean){
  const url=escapeXml(data.summary.page.url)
  const date=data.json.updatedAt
  const entries=data.json.statusReports.map(r=>{
    const name=escapeXml(r.title)
    const link=escapeXml(r.statusReportUpdates[0].message)
    const id=url+'/#notice-'+r.id+'-'+r.updatedAt
    return atom
      ? `<entry><title>${name}</title><id>${id}</id><updated>${r.updatedAt}</updated><link href="${link}"/><summary>${name}</summary></entry>`
      : `<item><title>${name}</title><guid isPermaLink="false">${id}</guid><link>${link}</link><pubDate>${new Date(r.updatedAt).toUTCString()}</pubDate><description>${escapeXml(name)}</description></item>`
  }).join('')
  const content=atom
    ? `<feed xmlns="http://www.w3.org/2005/Atom"><title>${title}</title><id>${url}/feed/atom</id><link rel="self" href="${url}/feed/atom"/><updated>${date}</updated><author><name>${title}</name></author>${entries}</feed>`
    : `<rss version="2.0"><channel><title>${title}</title><link>${url}</link><description>${escapeXml(data.json.description)}</description><lastBuildDate>${new Date(date).toUTCString()}</lastBuildDate>${entries}</channel></rss>`
  return '<?xml version="1.0" encoding="utf-8"?>'+content
}

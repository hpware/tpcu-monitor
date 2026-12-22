import {mkdtempSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {after as cleanup} from "node:test"
const dir=mkdtempSync(tmpdir()+"/tpcu-test-")
process.env.DATA_DIR=dir
cleanup(()=>rmSync(dir,{recursive:true,force:true}))
import assert from 'node:assert/strict'
import test from 'node:test'
import {issue,revoke,cookieName} from '../lib/session.ts'
import {execFileSync} from 'node:child_process'
import {PUT, DELETE, PATCH} from '../app/api/admin/route.ts'
import {overridden, snapshot, saveSample} from '../lib/store.ts'
import {services} from '../lib/services.ts'

process.env.OIDC_ISSUER="https://identity.example/application/o/test/"
process.env.OIDC_CLIENT_ID="monitor-test"
process.env.OIDC_CLIENT_SECRET="test-only"
const token = issue(60)
const post = 'https://aao.tpcu.edu.tw/p/406-1016-90579,r113.php?Lang=zh-tw'
function request(source=post, auth:string=token) {
  return new Request('http://localhost/api/admin',{method:'PUT',headers:{cookie:cookieName+'='+auth,origin:'https://monitor.example'},
    body:JSON.stringify({id:'newmoodle',reason:'test',source})})
}
test('Admin authorization, school source, persistent pin and removal', async ()=>{
  delete process.env.SITE_URL
  assert.equal((await PUT(request())).status,401)
  process.env.SITE_URL='https://monitor.example'
  const bad=request(); bad.headers.set('origin','https://other.example')
  assert.equal((await PUT(bad)).status,401)
  assert.equal((await DELETE(request(post,'wrong'))).status,401)
  assert.equal(overridden('newmoodle')?.source,post)
  for(const url of ['http://cc.tpcu.edu.tw/p','https://tpcu.edu.tw.invalid/p','https://fake@cc.tpcu.edu.tw/p','https://cc.tpcu.edu.tw/']){
    assert.equal((await PUT(request(url))).status,400)
  }
  assert.equal((await PUT(request())).status,200)
  saveSample('newmoodle',{at:Date.now(),up:true,ms:2})
  assert.equal(snapshot(services).find(s=>s.id==='newmoodle')?.override?.reason,'test')
  assert.equal((await DELETE(request())).status,200)
  execFileSync(process.execPath,['--input-type=module','-e',"import {overridden} from './lib/store.ts'; if(overridden('newmoodle')) process.exit(1)"])
  revoke(token)
  assert.equal((await PUT(request())).status,401)
})

import {POST,PUT as linkNotice,DELETE as removeNotice} from '../app/api/admin/notices/route.ts'
import {parseRow} from '../lib/notices.ts'
import {feeds,xml} from '../lib/feeds.ts'
import {notices,db} from '../lib/store.ts'
test('disable checks, publish and remove a tab-separated notice, preserve feed IDs',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const key=issue(60)
  function send(body:unknown){
    return new Request('https://monitor.example/api/admin',{method:'POST',headers:{origin:'https://monitor.example',cookie:cookieName+'='+key},body:JSON.stringify(body)})
  }
  assert.equal((await PATCH(send({id:'sw',enabled:false}))).status,200)
  assert.ok(!feeds().json.monitors.some(m=>m.id===7))
  await PATCH(send({id:'sw',enabled:true}))
  assert.equal(new Set(feeds().json.monitors.map(m=>m.id)).size,services.length)
  assert.ok(feeds().json.monitors.every(m=>m.id>0))
  const row={serviceId:'sw',...parseRow('TEST\t192.0.2.1\t2026-12-10 18:40\tContact admin\tBlocked\t \t \t[A & B]')}
  assert.equal((await POST(send({...row,ip:'bad'}))).status,400)
  assert.equal((await POST(send(row))).status,201)
  assert.match(xml(feeds(),false),/A &amp; B/)
  assert.equal((await removeNotice(send({id:notices()[0].id}))).status,204)
  assert.equal(notices().length,0)
  assert.equal((await POST(send({serviceId:'bad'}))).status,400)
  assert.equal((await POST(send({serviceId:'sw'}))).status,201)
  assert.equal((await POST(send({serviceId:'sw'}))).status,409)
  assert.equal(overridden('sw'),null)
  assert.ok(feeds().json.statusReports.some(r=>r.title.includes('學校已通報') && r.monitors.includes(7)))
  await removeNotice(send({id:notices()[0].id}))
  const legacy=db().prepare("INSERT INTO notices(host,ip,time,action,reason,detail) VALUES (?,?,?,?,?,?)").run(row.host,row.ip,row.time,row.action,row.reason,row.detail)
  assert.equal((await linkNotice(send({id:legacy.lastInsertRowid,serviceId:'sw'}))).status,204)
  assert.equal(notices()[0].serviceId,'sw')
  await removeNotice(send({id:notices()[0].id}))
})

test('healthy checks return to normal without a separate notification',()=>{
  const now=Date.now()
  saveSample('sw',{up:false,at:now-5000,ms:15})
  saveSample('sw',{up:true,degraded:true,at:now-4000,ms:15})
  const resolved=()=>feeds().json.statusReports.filter(r=>r.status==='resolved' && r.monitors.includes(7))
  assert.equal(resolved().length,0)
  saveSample('sw',{up:true,at:now-3000,ms:15})
  saveSample('sw',{up:true,at:now-2000,ms:15})
  assert.equal(resolved().length,0)
  assert.equal(feeds().json.monitors.find(m=>m.id===7)?.status,'success')
  assert.ok(!feeds().summary.incidents.some(i=>i.status==='resolved'))
  assert.equal(parseRow('LIB\t120.102.7.123').host,'iVideo')
})

test('legacy school reports retain their content and only the known iVideo address is linked',()=>{
  const legacyDir=mkdtempSync(tmpdir()+'/tpcu-legacy-')
  try {
    execFileSync(process.execPath,['--input-type=module','-e',`
      import {DatabaseSync} from 'node:sqlite'
      import assert from 'node:assert/strict'
      import {notices} from './lib/store.ts'
      const db=new DatabaseSync(process.env.DATA_DIR+'/monitor.sqlite')
      db.exec("CREATE TABLE notices(id INTEGER PRIMARY KEY,ip TEXT,time TEXT,detail TEXT); INSERT INTO notices VALUES(1,'120.102.7.123','2026-12-10T18:40','original'),(2,'192.0.2.1','2026-12-10T18:39','unknown')")
      db.close()
      assert.deepEqual(notices().map(n=>[n.serviceId,n.detail]),[['ivideo','original'],[null,'unknown']])
    `],{env:{...process.env,DATA_DIR:legacyDir}})
  } finally {
    rmSync(legacyDir,{recursive:true,force:true})
  }
})

import {placement,arranged,hidden} from '../lib/placement.ts'
import {PUT as saveLayout} from '../app/api/admin/layout/route.ts'
import {hourly} from '../lib/history.ts'

test('layout saves every service once, preserves checks and rejects stale edits',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const auth=issue(120)
  const save=(layout:unknown,key=auth)=>saveLayout(new Request('https://monitor.example/api/admin/layout',{
    method:'PUT',headers:{cookie:cookieName+'='+key,origin:'https://monitor.example'},body:JSON.stringify(layout)
  }))
  const layout=placement()
  assert.equal(layout.sections.at(-1)?.name,hidden)
  assert.equal((await save(layout,'wrong')).status,401)
  assert.equal((await save({...layout,sections:[]})).status,400)
  layout.sections[0].ids.push('sw')
  assert.equal((await save(layout)).status,400)
  layout.sections[0].ids.pop()
  layout.sections[0].ids=layout.sections[0].ids.filter(id=>id!=='sw')
  layout.sections.unshift({name:'常用服務',ids:['sw']})
  assert.equal((await save(layout)).status,204)
  assert.equal((await save(layout)).status,409)
  assert.equal(arranged()[0].group,'常用服務')
  assert.equal(arranged().length,services.length)
  assert.equal(feeds().json.monitors.find(m=>m.id===7)?.name,'新校務資訊系統')
  execFileSync(process.execPath,['--input-type=module','-e',"import {arranged} from './lib/placement.ts'; if(arranged()[0].group!=='常用服務')process.exit(1)"])
})

test('blocked announcements have a distinct status and clear like shutdowns',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const key=issue(120)
  const send=(kind:string)=>new Request('https://monitor.example/api/admin',{method:'PUT',
    headers:{cookie:cookieName+'='+key,origin:'https://monitor.example'},
    body:JSON.stringify({id:'sw',kind,reason:'test',source:post})})
  assert.equal((await PUT(send('other'))).status,400)
  assert.equal((await PUT(send('blocked'))).status,200)
  const override=overridden('sw')
  assert.equal(override?.kind,'blocked')
  assert.equal(hourly({history:[],override},Date.now()).at(-1)?.state,'公告封鎖')
  assert.match(xml(feeds(),false),/公告封鎖/)
  assert.equal((await DELETE(send('blocked'))).status,200)
  assert.equal(overridden('sw'),null)
})

test('built-in sections can be renamed or deleted without losing services or returning on restart',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const auth=issue(120)
  const save=(layout:unknown)=>saveLayout(new Request('https://monitor.example/api/admin/layout',{
    method:'PUT',headers:{cookie:cookieName+'='+auth,origin:'https://monitor.example'},body:JSON.stringify(layout)
  }))
  const layout=placement()
  const admin=layout.sections.find(s=>s.name==='校務行政')!
  const campus=layout.sections.find(s=>s.name==='校園網站')!
  admin.name=campus.name
  assert.equal((await save(layout)).status,400)
  admin.name='教務與行政'
  layout.sections=layout.sections.filter(s=>s!==campus)
  assert.equal((await save(layout)).status,400)
  admin.ids.push(...campus.ids)
  assert.equal((await save(layout)).status,204)
  assert.deepEqual(placement().sections,layout.sections)
  assert.equal(arranged().find(s=>s.id==='www')?.group,'教務與行政')
  execFileSync(process.execPath,['--input-type=module','-e',`
    import {placement} from './lib/placement.ts'
    const names=placement().sections.map(s=>s.name)
    if(!names.includes('教務與行政')||names.includes('校務行政')||names.includes('校園網站')) process.exit(1)
  `])
  const allHidden=placement()
  allHidden.sections=[{name:hidden,ids:services.map(s=>s.id)}]
  assert.equal((await save(allHidden)).status,204)
  assert.deepEqual(placement().sections,allHidden.sections)
})

import {POST as addDevice} from '../app/api/admin/devices/route.ts'
import {catalog,deviceUrl} from '../lib/devices.ts'
import {dailyCounts} from '../lib/store.ts'
import {daily} from '../lib/history.ts'

test('new devices join the worker catalog, placement and feeds with stable IDs',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const key=issue(60)
  const before=placement()
  const group=before.sections[0].name
  const send=(url:string,auth=key)=>addDevice(new Request('https://monitor.example/api/admin/devices',{method:'POST',
    headers:{origin:'https://monitor.example',cookie:cookieName+'='+auth},body:JSON.stringify({name:'新裝置',group,url})}))
  const url='https://device.example.org/status'
  assert.equal((await send(url,'bad')).status,401)
  for(const invalid of ['http://localhost','http://127.1','http://[::1]','http://[::ffff:192.168.0.2]','http://10.0.0.1','https://user:secret@device.example.org','file:///etc/hosts']){
    assert.equal(deviceUrl(invalid),null)
    assert.equal((await send(invalid)).status,400)
  }
  const result=await send(url)
  assert.equal(result.status,201)
  const {id}=await result.json()
  assert.equal(catalog().find(s=>s.id===id)?.url,url)
  assert.equal(arranged().find(s=>s.id===id)?.group,group)
  assert.equal(placement().revision,before.revision+1)
  assert.equal((await send(url)).status,409)
  assert.ok(feeds().json.monitors.some(m=>m.id>10000&&m.name==='新裝置'))
  execFileSync(process.execPath,['--input-type=module','-e',"import {catalog} from './lib/devices.ts'; if(!catalog().some(s=>s.name==='新裝置'))process.exit(1)"])
})

test('30 Taipei calendar days combine archived and raw checks without double counting',()=>{
  const now=Date.now()
  const day=86400000
  const midnight=Math.floor((now+28800000)/day)*day-28800000
  for(const [at,up] of [[midnight-30*day,true],[midnight-29*day,false],[midnight-day,true],[midnight-1,false],[midnight,true]] as const)
    saveSample('sample-test',{at,up,ms:5})
  const bins=daily({override:null},now,dailyCounts('sample-test',now))
  assert.equal(bins.length,30)
  assert.equal(bins[0].state,'異常')
  assert.equal(bins[1].state,'無資料')
  assert.equal(bins[28].state,'部分異常')
  assert.equal(bins[29].state,'正常')
  assert.equal(bins.reduce((sum,b)=>sum+b.up+b.down,0),4)
})

test('editing a notice keeps its start and the untyped iVideo notice becomes a school block once',async()=>{
  process.env.SITE_URL='https://monitor.example'
  const key=issue(60)
  const save=(kind:string)=>PUT(new Request('https://monitor.example/api/admin',{method:'PUT',
    headers:{origin:'https://monitor.example',cookie:cookieName+'='+key},body:JSON.stringify({id:'ivideo',kind,reason:'test',source:post})}))
  const restart=()=>execFileSync(process.execPath,['--input-type=module','-e',"import {db} from './lib/store.ts'; db()"])
  const old={reason:'test',source:post,since:Date.now()-86400000}
  db().prepare('INSERT OR REPLACE INTO overrides VALUES (?,?)').run('ivideo',JSON.stringify(old))
  db().prepare('INSERT OR REPLACE INTO overrides VALUES (?,?)').run('newmoodle',JSON.stringify(old))
  restart()
  assert.deepEqual(overridden('ivideo'),{...old,kind:'blocked'})
  assert.deepEqual(overridden('newmoodle'),old)
  assert.equal((await save('offline')).status,200)
  assert.deepEqual(overridden('ivideo'),{...old,kind:'offline'})
  restart()
  assert.equal(overridden('ivideo')?.kind,'offline')
  db().prepare('INSERT OR REPLACE INTO overrides VALUES (?,NULL)').run('ivideo')
  restart()
  assert.equal(overridden('ivideo'),null)
})

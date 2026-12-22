import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {after,test} from 'node:test'
import assert from 'node:assert/strict'
const dir=mkdtempSync(tmpdir()+'/tpcu-interval-')
process.env.DATA_DIR=dir
process.env.SITE_URL='https://monitor.example'
process.env.OIDC_ISSUER='https://identity.example/'
process.env.OIDC_CLIENT_ID='monitor-test'
process.env.OIDC_CLIENT_SECRET='test-only'
after(()=>rmSync(dir,{recursive:true,force:true}))
import {PUT} from '../app/api/admin/interval/route.ts'
import {issue,cookieName} from '../lib/session.ts'
import {checkInterval,db,saveSample} from '../lib/store.ts'
import {boardData} from '../lib/board.ts'
import {feeds} from '../lib/feeds.ts'
import {due,every,nextWake,staleAfter} from '../lib/interval.ts'

const send=(minutes:unknown,auth=issue(60))=>PUT(new Request('https://monitor.example/api/admin/interval',{
  method:'PUT',headers:{origin:'https://monitor.example',cookie:cookieName+'='+auth},body:JSON.stringify({minutes})
}))

test('administrators change the interval, invalid values and visitors cannot',async()=>{
  assert.equal(checkInterval(),5)
  assert.equal((await send(10,'wrong')).status,401)
  for(const bad of [0,2,-1,60,'10',null]) assert.equal((await send(bad)).status,400)
  assert.equal(checkInterval(),5)
  assert.equal((await send(30)).status,204)
  assert.equal(checkInterval(),30)
  assert.equal(boardData().minutes,30)
  assert.match(feeds().json.description,/每 30 分鐘自動檢查/)
})

test('results stay current for the chosen interval and expire after missed rounds',async()=>{
  saveSample('sw',{at:Date.now()-20*60000,up:true,ms:1})
  const status=()=>feeds().json.monitors.find(m=>m.id===7)!.status
  assert.equal(status(),'success')
  await send(5)
  assert.equal(status(),'unknown')
  assert.equal(staleAfter(5),11*60000)
})

test('only due services are probed and new devices do not wait for a round',()=>{
  const services=[{id:'old'},{id:'recent'},{id:'new'}]
  const now=100*60000
  const attempted=new Map([['old',now-5*60000],['recent',now-4*60000]])
  assert.deepEqual(due(services,attempted,now,5).map(s=>s.id),['old','new'])
  assert.deepEqual(due(services,attempted,now,1).map(s=>s.id),['old','recent','new'])
  assert.deepEqual(due(services,attempted,now,10).map(s=>s.id),['new'])
})

test('the worker wakes within 10 seconds so its heartbeat stays fresh',()=>{
  const now=100*60000
  const wake=(entries:[string,number][],ids=['a','b'])=>nextWake(ids.map(id=>({id})),new Map(entries),now,30)
  assert.equal(wake([['a',now],['b',now]]),10000)
  assert.equal(wake([['a',now-30*60000+4000],['b',now]]),4000)
  assert.equal(wake([['a',0],['b',now]]),1000)
  assert.equal(wake([]),10000)
  assert.equal(wake([],[]),10000)
})

test('an invalid stored interval falls back to the default',()=>{
  db().prepare("INSERT OR REPLACE INTO settings VALUES ('interval','abc')").run()
  assert.equal(checkInterval(),5)
})

test('interval wording reads naturally in each language',()=>{
  assert.deepEqual([every('zh-TW',1),every('zh-TW',5),every('en',1),every('en',5),every('vi',5)],
    ['每分鐘','每 5 分鐘','every minute','every 5 minutes','mỗi 5 phút'])
})

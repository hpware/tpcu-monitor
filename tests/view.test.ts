import {test} from 'node:test'
import assert from 'node:assert/strict'
import {timestamp,viewFromUrl,viewUrl} from '../lib/view.ts'
import {hourly,hourlyTotals} from '../lib/history.ts'

test('language and range changes preserve one another, unrelated parameters and anchors',()=>{
  const start=new URL('https://monitor.example/zh?x=1#service-sw')
  const hours=viewUrl(start,{month:false})
  const vi=viewUrl(hours,{locale:'vi'})
  assert.equal(vi.href,'https://monitor.example/vi?x=1&range=24h#service-sw')
  assert.deepEqual(viewFromUrl(vi,'zh-TW'),{month:false,locale:'vi'})
  assert.deepEqual(viewFromUrl(hours,'en'),{month:false,locale:'zh-TW'})
  assert.deepEqual(viewFromUrl(start,'en'),{month:true,locale:'zh-TW'})
  assert.deepEqual(viewFromUrl(new URL('/',start),'vi'),{month:true,locale:'vi'})
})

test('hourly counts render the same bars as raw samples',()=>{
  const now=Date.now()
  const history=[{at:now-86400000,up:true,ms:1},{at:now-1,up:true,degraded:true,ms:1},{at:now,up:false,ms:1}]
  const totals=[{slot:0,healthy:1,down:0,degraded:0},{slot:23,healthy:0,down:1,degraded:1}]
  assert.deepEqual(hourlyTotals({override:null},now,totals),hourly({history,override:null},now))
})

test('populated SQLite rows use integer hour slots and serialize to client components',async()=>{
  const {mkdtempSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const dir=mkdtempSync(tmpdir()+'/tpcu-view-')
  process.env.DATA_DIR=dir
  try{
    const {saveSample}=await import('../lib/store.ts')
    const {boardData}=await import('../lib/board.ts')
    saveSample('sw',{at:Date.now()-4500000,up:true,ms:5})
    const row=boardData().rows.find(r=>r.id==='sw')!
    assert.deepEqual(row.hours,[{slot:22,healthy:1,degraded:0,down:0}])
    assert.equal(Object.getPrototypeOf(row.days[0]),Object.prototype)
    assert.equal(hourlyTotals(row,Date.now(),row.hours)[22].state,'正常')
  }finally{rmSync(dir,{recursive:true,force:true})}
})

import {statusLabel} from '../lib/status-label.ts'
import {translator} from '../lib/i18n.ts'
test('service rows use one short status label and keep both causes',()=>{
  const t=translator('zh-TW')
  assert.equal(statusLabel(t,'異常','TLS 憑證已過期 · HTTP 503'),'HTTP 503 · 憑證過期')
  assert.equal(statusLabel(t,'降級','TLS 憑證已過期'),'憑證過期')
  assert.equal(statusLabel(t,'停機','HTTP 503'),'公告停機')
  assert.equal(statusLabel(t,'未知','HTTP 503'),'未知')
  for(const lang of ['en','vi'] as const) assert.doesNotMatch(statusLabel(translator(lang),'異常','TLS 憑證已過期 · HTTP 503'),/\p{Script=Han}/u)
})

test('timestamps contain only plain spaces so server and browser text match',()=>{
  assert.equal(timestamp(Date.parse('2026-12-22T13:26:00+08:00'),'zh-TW'),'12/22 13:26')
  for(const locale of ['en','vi'] as const) assert.doesNotMatch(timestamp(0,locale),/[^\S ]/)
})

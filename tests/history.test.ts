import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hourly} from '../lib/history.ts'

const now = 86400000
const sample = (at:number, up=true) => ({at,up,ms:12})
test('rolling hours include both window edges, mixed outcomes and unobserved hours',()=>{
  const bins = hourly({history:[sample(-1,false),sample(0),sample(3600000,false),sample(now-10,false),sample(now)],override:null}, now)
  assert.equal(bins.length,24)
  assert.equal(bins[0].state,'正常')
  assert.equal(bins[1].state,'異常')
  assert.equal(bins[2].state,'無資料')
  assert.equal(bins[23].state,'部分異常')
})
test('a school shutdown only affects hours overlapping the notice',()=>{
  const bins = hourly({history:[],override:{since:now-3600000,source:'',reason:''}},now)
  assert.equal(bins[22].state,'無資料')
  assert.equal(bins[23].state,'公告停機')
})

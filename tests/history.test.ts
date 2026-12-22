import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daily,hourly} from '../lib/history.ts'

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
test('a day keeps its color through isolated failures but not real outages',()=>{
  const today=Math.floor((now+8*3600000)/86400000)
  const state=(healthy:number,degraded:number,down:number)=>daily({override:null},now,[{day:today,healthy,degraded,down}]).at(-1)!
  assert.equal(state(422,0,1).state,'正常')
  assert.equal(state(422,0,1).down,1)
  assert.equal(state(0,422,1).state,'降級')
  assert.equal(state(416,0,7).state,'部分異常')
  assert.equal(state(0,0,1).state,'異常')
  assert.equal(state(1426,0,14).state,'正常')
  assert.equal(state(1425,0,15).state,'部分異常')
  assert.equal(state(1425,15,0).state,'降級')
  assert.equal(state(1412,14,14).state,'部分異常')
  assert.equal(state(95,0,1).state,'正常')
  assert.equal(state(47,0,1).state,'正常')
  assert.equal(state(46,0,2).state,'部分異常')
  assert.equal(state(1,0,1).state,'部分異常')
  assert.equal(state(0,0,48).state,'異常')
  const hour=hourly({history:Array.from({length:200},(_,i)=>sample(now-i,i>0)),override:null},now)
  assert.equal(hour[23].state,'部分異常')
})

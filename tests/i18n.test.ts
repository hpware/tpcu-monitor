import test from 'node:test'
import assert from 'node:assert/strict'
import {translator,translateError} from '../lib/i18n.ts'
import {services} from '../lib/services.ts'
import {title,disclaimer} from '../lib/site.ts'

test('Traditional Chinese is unchanged and custom messages pass through',()=>{
  assert.equal(translator('zh-TW')(title),title)
  assert.equal(translator('en')('自訂通報內容'),'自訂通報內容')
  assert.equal(translator('en')('constructor'),'constructor')
})

test('English covers the service list, key status labels and combined errors',()=>{
  const t=translator('en')
  for(const key of [title,disclaimer,'正常','公告停機','未知','降級','異常','部分異常','無資料',
      '管理','原始碼','登入','學校公告','學校已通報','監測總覽',...services.flatMap(s=>[s.name,s.group])]){
    assert.doesNotMatch(t(key),/\p{Script=Han}/u,key)
  }
  const error=translateError(t,'TLS 憑證已過期 · HTTP 503')
  assert.match(error,/503/)
  assert.doesNotMatch(error,/\p{Script=Han}/u)
})

import english from '../lib/en.json' with {type:'json'}
import vietnamese from '../lib/vi.json' with {type:'json'}

test('Vietnamese covers the same interface and retains dynamic spacing',()=>{
  const t=translator('vi')
  assert.deepEqual(Object.keys(vietnamese).sort(),Object.keys(english).sort())
  for(const key of Object.keys(english)){
    assert.ok(t(key).trim())
    assert.doesNotMatch(t(key),/\p{Script=Han}/u)
    assert.deepEqual(t(key).match(/\{\w+\}/g),key.match(/\{\w+\}/g),key)
    assert.deepEqual(translator('en')(key).match(/\{\w+\}/g),key.match(/\{\w+\}/g),key)
    assert.equal(t(key).startsWith(' '),translator('en')(key).startsWith(' '),key)
  }
})

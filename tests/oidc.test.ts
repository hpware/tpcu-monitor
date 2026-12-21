import test from 'node:test'
import assert from 'node:assert/strict'
import * as oidc from 'openid-client'
import {oidcSettings,provider} from '../lib/oidc.ts'

test('SSO requires a secure issuer and both client credentials',()=>{
  process.env.OIDC_CLIENT_ID='test-client'
  process.env.OIDC_CLIENT_SECRET='test-only'
  for(const issuer of ['','http://id.example/','https://user@id.example/','not a URL','https://id.example/?test']){
    process.env.OIDC_ISSUER=issuer
    assert.equal(oidcSettings(),null)
  }
  process.env.OIDC_ISSUER='https://id.example/'
  delete process.env.OIDC_CLIENT_SECRET
  assert.equal(oidcSettings(),null)
  process.env.OIDC_CLIENT_SECRET='test-only'
  delete process.env.OIDC_CLIENT_ID
  assert.equal(oidcSettings(),null)
})

test('uses the configured issuer and sends the secret only on token exchange',async t=>{
  const issuer='https://id.example/application/o/demo/'
  process.env.OIDC_ISSUER=issuer
  process.env.OIDC_CLIENT_ID='test-client'
  process.env.OIDC_CLIENT_SECRET='test-secret'
  const settings=oidcSettings()
  assert.ok(settings)
  let auth:string|null=null
  t.mock.method(globalThis,'fetch',async (url:URL, init:RequestInit)=>{
    if(String(url)===issuer+'.well-known/openid-configuration'){
      assert.equal(new Headers(init.headers).get('authorization'),null)
      return Response.json({issuer,authorization_endpoint:issuer+'authorize',token_endpoint:issuer+'token'})
    }
    assert.equal(String(url),issuer+'token')
    auth=new Headers(init.headers).get('authorization')
    return Response.json({error:'invalid_grant'},{status:400})
  })
  const config=await provider(settings)
  const url=oidc.buildAuthorizationUrl(config,{scope:'openid',response_type:'code'})
  assert.equal(url.searchParams.get('client_id'),settings.clientId)
  assert.ok(!url.href.includes(settings.secret))
  await assert.rejects(oidc.authorizationCodeGrant(config,new URL('https://monitor.example/admin/callback?code=test')))
  const [scheme,encoded]=String(auth).split(' ')
  assert.equal(scheme,'Basic')
  assert.equal(decodeURIComponent(Buffer.from(encoded,'base64').toString()),'test-client:test-secret')
})

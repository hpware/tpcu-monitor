import {SignJWT} from 'jose'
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
  const {client:config}=await provider(settings)
  const url=oidc.buildAuthorizationUrl(config,{scope:'openid',response_type:'code'})
  assert.equal(url.searchParams.get('client_id'),settings.clientId)
  assert.ok(!url.href.includes(settings.secret))
  await assert.rejects(oidc.authorizationCodeGrant(config,new URL('https://monitor.example/admin/callback?code=test')))
  const [scheme,encoded]=String(auth).split(' ')
  assert.equal(scheme,'Basic')
  assert.equal(decodeURIComponent(Buffer.from(encoded,'base64').toString()),'test-client:test-secret')
})


test('HS256-only issuer requires a valid signature, state and nonce',async t=>{
  const issuer=new URL('https://id.example/application/o/test/')
  const clientId='monitor'
  const secret='test-secret-32-bytes-long-at-least'
  const flow={state:'test-state',nonce:'test-nonce',verifier:oidc.randomPKCECodeVerifier()}
  const callback=new URL('https://monitor.example/admin/callback?state=test-state&code=test')
  let key=secret
  t.mock.method(globalThis,'fetch',async (url:URL)=>{
    if(String(url)===issuer+'.well-known/openid-configuration'){
      return Response.json({issuer:issuer.href,token_endpoint:issuer+'token',id_token_signing_alg_values_supported:['HS256']})
    }
    assert.equal(String(url),issuer+'token')
    const id_token=await new SignJWT({nonce:flow.nonce,groups:['tpcu-monitor-admins']})
      .setProtectedHeader({alg:'HS256'}).setIssuer(issuer.href).setAudience(clientId)
      .setSubject('user').setIssuedAt().setExpirationTime('5m').sign(new TextEncoder().encode(key))
    return Response.json({token_type:'Bearer',access_token:'test',id_token})
  })
  const {exchange}=await provider({issuer,clientId,secret})
  assert.deepEqual((await exchange(callback,flow)).claims()?.groups,['tpcu-monitor-admins'])
  await assert.rejects(exchange(callback,{...flow,nonce:'wrong'}))
  await assert.rejects(exchange(callback,{...flow,state:'wrong'}))
  key+='wrong'
  await assert.rejects(exchange(callback,flow),{code:'ERR_JWS_SIGNATURE_VERIFICATION_FAILED'})
})

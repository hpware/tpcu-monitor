import * as oidc from 'openid-client'
import {NextResponse, type NextRequest} from 'next/server'
import {allowed,origin,issue,cookieName,options} from '../../../lib/session'
import {oidcSettings,provider} from '../../../lib/oidc'

export async function GET(req:NextRequest){
  const site=origin()
  const settings=oidcSettings()
  if(!site || !settings) return new Response(null,{status:303,headers:{Location:'/'}})
  const finish=(error?:'login'|'group')=>{
    const res=NextResponse.redirect(site+(error?'/':'/admin'),303)
    if(error) res.cookies.set('__Host-login-notice',error,{...options,httpOnly:false,maxAge:30})
    res.cookies.set('__Host-flow','',{...options,maxAge:0})
    res.headers.set('Referrer-Policy','no-referrer')
    return res
  }
  try {
    const {state,nonce,verifier}=JSON.parse(req.cookies.get('__Host-flow')?.value || '{}')
    if(![state,nonce,verifier].every(v=>typeof v==='string' && v.length>=32)) return finish('login')
    const config=await provider(settings)
    const tokens=await oidc.authorizationCodeGrant(config,new URL(site+'/admin/callback'+req.nextUrl.search),{
      expectedState:state,expectedNonce:nonce,pkceCodeVerifier:verifier,idTokenExpected:true
    })
    const claims=tokens.claims()
    if(!claims) return finish('login')
    const groups=claims.groups ?? (await oidc.fetchUserInfo(config,tokens.access_token,claims.sub)).groups
    if(!allowed(groups)) return finish('group')
    const maxAge=Math.min(3600,claims.exp-Math.floor(Date.now()/1000))
    if(maxAge<=0) return finish('login')
    const res=finish()
    res.cookies.set(cookieName,issue(maxAge),{...options,maxAge})
    return res
  } catch {return finish('login')}
}

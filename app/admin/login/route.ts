import * as oidc from 'openid-client'
import {NextResponse} from 'next/server'
import {origin,options} from '../../../lib/session'
import {provider} from '../../../lib/oidc'

export async function GET(){
  const site=origin()
  if(!site) return new Response(null,{status:303,headers:{Location:'/?error=setup'}})
  try {
    const config=await provider()
    const verifier=oidc.randomPKCECodeVerifier()
    const state=oidc.randomState()
    const nonce=oidc.randomNonce()
    const url=oidc.buildAuthorizationUrl(config,{
      scope:'openid profile',redirect_uri:site+'/admin/callback',response_type:'code',state,nonce,
      code_challenge_method:'S256',code_challenge:await oidc.calculatePKCECodeChallenge(verifier)
    })
    const res=NextResponse.redirect(url)
    res.cookies.set('__Host-flow',JSON.stringify({state,nonce,verifier}),{...options,maxAge:600})
    return res
  } catch {return NextResponse.redirect(site+'/?error=provider')}
}

import * as oidc from 'openid-client'
import {NextResponse} from 'next/server'
import {origin,options} from '../../../lib/session'
import {oidcSettings,provider} from '../../../lib/oidc'

export async function POST(req:Request){
  const site=origin()
  const settings=oidcSettings()
  if(!site || !settings) return NextResponse.json({error:'尚未設定單一登入。'},{status:503})
  if(req.headers.get('origin')!==site) return NextResponse.json({error:'請從本站登入。'},{status:403})
  try {
    const {client:config}=await provider(settings)
    const verifier=oidc.randomPKCECodeVerifier()
    const state=oidc.randomState()
    const nonce=oidc.randomNonce()
    const url=oidc.buildAuthorizationUrl(config,{
      scope:'openid profile',redirect_uri:site+'/admin/callback',response_type:'code',state,nonce,
      code_challenge_method:'S256',code_challenge:await oidc.calculatePKCECodeChallenge(verifier)
    })
    const res=NextResponse.json({url:url.href},{headers:{'Cache-Control':'no-store'}})
    res.cookies.set('__Host-flow',JSON.stringify({state,nonce,verifier}),{...options,maxAge:600})
    return res
  } catch {return NextResponse.json({error:'無法連線至登入服務，請稍後再試。'},{status:502})}
}

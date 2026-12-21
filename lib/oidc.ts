import {jwtVerify} from "jose"
import * as oidc from 'openid-client'

export function oidcSettings(){
  const issuer = URL.parse(process.env.OIDC_ISSUER?.trim() ?? '')
  const clientId = process.env.OIDC_CLIENT_ID?.trim()
  const secret = process.env.OIDC_CLIENT_SECRET
  if (!issuer || issuer.protocol !== 'https:' || issuer.username || issuer.password ||
      issuer.search || issuer.hash || !clientId || !secret?.trim()) return null
  return {issuer, clientId, secret}
}

export async function provider(settings:NonNullable<ReturnType<typeof oidcSettings>>){
  const {issuer,clientId,secret} = settings
  const config = await oidc.discovery(issuer, clientId, {}, oidc.ClientSecretBasic(secret))
  const metadata=config.serverMetadata()
  const algorithms=metadata.id_token_signing_alg_values_supported
  // Select the verification method from trusted discovery, never the token header.
  const symmetric=algorithms?.length===1 && algorithms[0]==='HS256'
  const client=new oidc.Configuration(metadata,clientId,{
    id_token_signed_response_alg:symmetric?'HS256':'RS256'
  },oidc.ClientSecretBasic(secret))
  if(!symmetric) oidc.enableNonRepudiationChecks(client)
  return {
    client,
    async exchange(url:URL,flow:{state:string;nonce:string;verifier:string}){
      const tokens=await oidc.authorizationCodeGrant(client,url,{
        expectedState:flow.state,expectedNonce:flow.nonce,pkceCodeVerifier:flow.verifier,idTokenExpected:true
      })
      if(symmetric){
        if(!tokens.id_token) throw new Error('Missing ID token')
        await jwtVerify(tokens.id_token,new TextEncoder().encode(secret),{
          algorithms:['HS256'],issuer:issuer.href,audience:clientId
        })
      }
      return tokens
    }
  }
}

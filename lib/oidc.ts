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
  oidc.enableNonRepudiationChecks(config)
  return config
}

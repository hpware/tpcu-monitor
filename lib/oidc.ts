import * as oidc from 'openid-client'
export async function provider(){
  const issuer=new URL('https://sso2.yhw.tw/application/o/tpcu-monitor/')
  const config=await oidc.discovery(issuer,process.env.OIDC_CLIENT_ID || 'tpcu-monitor',{},oidc.None())
  oidc.enableNonRepudiationChecks(config)
  return config
}

import {createHash,randomBytes} from 'node:crypto'
import {db} from './store.ts'
import {oidcSettings} from "./oidc.ts"

export const cookieName = '__Host-tpcu'
export const options = {httpOnly:true,secure:true,sameSite:'lax' as const,path:'/'}
export function origin(){
  const value=process.env.SITE_URL
  if(!value) return null
  const u=URL.parse(value)
  return u?.protocol==='https:' && u.origin===value ? value : null
}
export function allowed(groups:unknown) {
  return Array.isArray(groups) && groups.includes('tpcu-monitor-admins')
}
function hash(value:string){
  const scope=[process.env.OIDC_ISSUER,process.env.OIDC_CLIENT_ID,value]
  return createHash("sha256").update(JSON.stringify(scope)).digest("hex")
}
export function issue(seconds:number){
  const value=randomBytes(32).toString('hex')
  db().prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  db().prepare('INSERT INTO sessions VALUES (?,?)').run(hash(value),Date.now()+seconds*1000)
  return value
}
export function valid(value?:string){
  return !!(origin() && value && oidcSettings() && db().prepare('SELECT 1 FROM sessions WHERE hash=? AND expires>?').get(hash(value),Date.now()))
}
export function revoke(value:string){
  db().prepare('DELETE FROM sessions WHERE hash=?').run(hash(value))
}
export function authorized(request:Request){
  const value=request.headers.get('cookie')?.split(/;\s*/).find(s=>s.startsWith(cookieName+'='))?.split('=')[1]
  return request.headers.get('origin')===origin() && valid(value)
}

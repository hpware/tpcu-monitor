import {translateError} from './i18n.ts'

export function statusLabel(t:(key:string)=>string,status:string,error?:string){
  if(status==='停機') return t('公告停機')
  if(!error || (status!=='異常' && status!=='降級')) return t(status)
  const causes=error.split(' · ')
  return causes.reverse().map(cause=>{
    if(cause==='TLS 憑證已過期') return t('憑證過期')
    if(cause==='TLS 憑證驗證失敗') return t('憑證異常')
    return translateError(t,cause)
  }).join(' · ')
}

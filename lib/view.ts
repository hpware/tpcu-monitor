import type {Locale} from './i18n.ts'

export type View={locale:Locale;month:boolean}
export function viewFromUrl(url:URL,fallback:Locale):View{
  const path=url.pathname.replace(/\/$/,'')
  const locale=path==='/zh'?'zh-TW':path==='/en'?'en':path==='/vi'?'vi':fallback
  return {locale,month:url.searchParams.get('range')!=='24h'}
}
// Node and browsers ship different ICU spacing, which breaks hydration unless normalized.
export function timestamp(at:number,locale:Locale){
  return new Date(at).toLocaleString(locale,{
    timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).replace(/\s/g,' ')
}
export function viewUrl(current:URL,change:Partial<View>){
  const url=new URL(current)
  if(change.locale) url.pathname=change.locale==='zh-TW'?'/zh':'/'+change.locale
  if(change.month!==undefined) url.searchParams.set('range',change.month?'30d':'24h')
  return url
}

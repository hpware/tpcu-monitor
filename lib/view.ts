import type {Locale} from './i18n.ts'

export type View={locale:Locale;month:boolean}
export function viewFromUrl(url:URL,fallback:Locale):View{
  const path=url.pathname.replace(/\/$/,'')
  const locale=path==='/zh'?'zh-TW':path==='/en'?'en':path==='/vi'?'vi':fallback
  return {locale,month:url.searchParams.get('range')!=='24h'}
}
export function viewUrl(current:URL,change:Partial<View>){
  const url=new URL(current)
  if(change.locale) url.pathname=change.locale==='zh-TW'?'/zh':'/'+change.locale
  if(change.month!==undefined) url.searchParams.set('range',change.month?'30d':'24h')
  return url
}

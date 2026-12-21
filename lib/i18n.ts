import vietnamese from './vi.json' with {type:'json'}
import english from './en.json' with {type:'json'}

export type Locale = 'zh-TW' | 'en' | 'vi'
export function translator(locale:Locale){
  const messages:Record<string,string> = locale==='vi' ? vietnamese : english
  return (key:string) => locale!=='zh-TW' && Object.hasOwn(messages,key) ? messages[key] : key
}
export function translateError(t:(key:string)=>string, error?:string){
  return error?.split(' · ').map(t).join(' · ') ?? ''
}

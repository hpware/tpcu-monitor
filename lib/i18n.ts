import english from './en.json' with {type:'json'}

export type Locale = 'zh-TW' | 'en'
export function translator(locale:Locale){
  const messages:Record<string,string> = english
  return (key:string) => locale==='en' && Object.hasOwn(messages,key) ? messages[key] : key
}
export function translateError(t:(key:string)=>string, error?:string){
  return error?.split(' · ').map(t).join(' · ') ?? ''
}

import {cookies} from 'next/headers'
import {notFound} from 'next/navigation'
import type {Locale} from './i18n'

export type PageProps = {params:Promise<{lang?:string[]}>}

export async function getLocale():Promise<Locale>{
  const saved=(await cookies()).get('tpcu-lang')?.value
  return saved==='vi' || saved==='en' ? saved : 'zh-TW'
}

export async function pageLocale(params:PageProps['params']):Promise<Locale>{
  const {lang}=await params
  if(!lang?.length) return getLocale()
  if(lang.length!==1) notFound()
  if(lang[0]==='zh') return 'zh-TW'
  if(lang[0]==='en' || lang[0]==='vi') return lang[0]
  notFound()
}

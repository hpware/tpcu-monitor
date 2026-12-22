'use client'

import type {View} from '../lib/view'
import {useEffect,type MouseEvent} from 'react'
import {Languages} from 'lucide-react'
import type {Locale} from '../lib/i18n'

const languages = [
  {id:'zh-TW',path:'/zh',label:'繁體中文'},
  {id:'en',path:'/en',label:'English'},
  {id:'vi',path:'/vi',label:'Tiếng Việt'},
] as const

function remember(locale:Locale){
  document.cookie='tpcu-lang='+locale+'; Path=/; Max-Age=31536000; SameSite=Lax'
}

export default function Language({locale,month,navigate}:View & {navigate:(e:MouseEvent<HTMLAnchorElement>,change:Partial<View>)=>void}){
  useEffect(()=>{remember(locale)},[locale])
  return <div className="languages">
    <Languages size={16} aria-hidden="true"/>
    {languages.map(({id,path,label})=>
      <a href={month?path:path+'?range=24h'} onClick={e=>navigate(e,{locale:id})} key={id} lang={id} hrefLang={id} aria-current={id===locale?'page':undefined}>{label}</a>
    )}
  </div>
}

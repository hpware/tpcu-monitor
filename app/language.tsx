'use client'

import {useEffect} from 'react'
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

export default function Language({locale}:{locale:Locale}){
  useEffect(()=>{remember(locale)},[locale])
  return <div className="languages">
    <Languages size={16} aria-hidden="true"/>
    {languages.map(({id,path,label})=>
      <a href={path} key={id} lang={id} hrefLang={id} aria-current={id===locale?'page':undefined}>{label}</a>
    )}
  </div>
}

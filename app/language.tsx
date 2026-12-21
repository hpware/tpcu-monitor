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

export default function Language({locale,admin=false}:{locale:Locale;admin?:boolean}){
  useEffect(()=>{if(!admin) remember(locale)},[locale,admin])
  return <div className="languages">
    <Languages size={16} aria-hidden="true"/>
    {languages.map(({id,path,label})=>admin ?
      <button type="button" key={id} lang={id} aria-pressed={id===locale}
        onClick={()=>{remember(id);window.location.reload()}}>{label}</button> :
      <a href={path} key={id} lang={id} hrefLang={id} aria-current={id===locale?'page':undefined}>{label}</a>
    )}
  </div>
}

'use client'

import {Languages} from 'lucide-react'
import type {Locale} from '../lib/i18n'

export default function Language({locale}:{locale:Locale}){
  const next=locale==='en'?'zh-TW':'en'
  function change(){
    document.cookie='tpcu-lang='+next+'; Path=/; Max-Age=31536000; SameSite=Lax'
    window.location.reload()
  }
  return <button type="button" className="language" lang={next} onClick={change}>
    <Languages size={16} aria-hidden="true"/>{next==='en'?'English':'繁體中文'}
  </button>
}

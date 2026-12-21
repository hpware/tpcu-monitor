'use client'

import {translator,type Locale} from '../lib/i18n'
import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Toaster, toast} from 'sonner'

const failure = '登入失敗，請稍後再試。'

export default function Footer({loggedIn,locale}:{loggedIn:boolean;locale:Locale}){
  const t=translator(locale)
  const router=useRouter()
  const [busy,setBusy]=useState(false)

  useEffect(()=>{
    // Only the external OIDC round trip needs a one-time notification.
    const notice=document.cookie.match(/(?:^|;\s*)__Host-login-notice=(group|login)(?:;|$)/)?.[1]
    if(notice){
      document.cookie='__Host-login-notice=; Max-Age=0; Path=/; Secure; SameSite=Lax'
      toast.error(t(notice==='group'?'此帳號沒有管理權限。':failure))
    }
    const timer=setInterval(()=>router.refresh(),60000)
    return ()=>clearInterval(timer)
  },[router])

  async function login(){
    setBusy(true)
    try {
      const response=await fetch('/admin/login',{method:'POST',signal:AbortSignal.timeout(15000)})
      const result=await response.json()
      if(!response.ok || !result.url){
        toast.error(t(result.error || failure))
        return
      }
      window.location.assign(result.url)
    } catch {
      toast.error(t(failure))
    } finally {
      setBusy(false)
    }
  }

  return <footer>
    <Toaster position="bottom-left" />
    <span>{t('非官方監測 · 每分鐘更新')}</span>
    <a href="/feed/rss">RSS</a>
    <a href="/feed/json">JSON</a>
    <a href="https://github.com/hpware/tpcu-monitor">{t('原始碼')}</a>
    <nav>
      <a href="/admin">{t('管理')}</a>
      {!loggedIn && <button disabled={busy} onClick={login}>{t(busy?'登入中…':'登入')}</button>}
    </nav>
  </footer>
}

'use client'

import {translator,type Locale} from '../lib/i18n'
import {every} from '../lib/interval'
import {useEffect, useState} from 'react'
import {Toaster, toast} from 'sonner'

import {loginNotices,type LoginNotice} from '../lib/login-notice'

const failure=loginNotices.login

export default function Footer({loggedIn,locale,minutes}:{minutes:number;loggedIn:boolean;locale:Locale}){
  const t=translator(locale)
  const [busy,setBusy]=useState(false)

  useEffect(()=>{
    // Only the external OIDC round trip needs a one-time notification.
    const notice=document.cookie.match(/(?:^|;\s*)__Host-login-notice=([a-z]+)(?:;|$)/)?.[1]
    if(notice && Object.hasOwn(loginNotices,notice)){
      document.cookie='__Host-login-notice=; Max-Age=0; Path=/; Secure; SameSite=Lax'
      toast.error(t(loginNotices[notice as LoginNotice]))
    }
  },[])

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
    <Toaster richColors position="bottom-left" />
    <span>{t('非官方監測 · {every}更新').replace('{every}',every(locale,minutes))}</span>
    <a href="/feed/rss">RSS</a>
    <a href="/feed/json">JSON</a>
    <a href="https://github.com/hpware/tpcu-monitor">{t('原始碼')}</a>
    <nav>
      {loggedIn ? <>
        <a href="/admin">{t('管理')}</a>
        <form method="post" action="/admin/logout"><button type="submit">{t('登出')}</button></form>
      </> : <button disabled={busy} onClick={login}>{t(busy?'登入中…':'登入')}</button>}
    </nav>
  </footer>
}

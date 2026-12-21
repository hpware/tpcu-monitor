'use client'

import {useEffect, useState} from 'react'
import {useRouter} from 'next/navigation'
import {Toaster, toast} from 'sonner'

const failure = '登入失敗，請稍後再試。'

export default function Footer({loggedIn}:{loggedIn:boolean}){
  const router=useRouter()
  const [busy,setBusy]=useState(false)

  useEffect(()=>{
    // Only the external OIDC round trip needs a one-time notification.
    const notice=document.cookie.match(/(?:^|;\s*)__Host-login-notice=(group|login)(?:;|$)/)?.[1]
    if(notice){
      document.cookie='__Host-login-notice=; Max-Age=0; Path=/; Secure; SameSite=Lax'
      toast.error(notice==='group'?'此帳號沒有管理權限。':failure)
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
        toast.error(result.error || failure)
        return
      }
      window.location.assign(result.url)
    } catch {
      toast.error(failure)
    } finally {
      setBusy(false)
    }
  }

  return <footer>
    <Toaster position="bottom-left" />
    <span>非官方監測 · 每分鐘更新</span>
    <a href="/feed/rss">RSS</a>
    <a href="/feed/json">JSON</a>
    <nav>
      <a href="/admin">管理</a>
      {!loggedIn && <button disabled={busy} onClick={login}>{busy?'登入中…':'登入'}</button>}
    </nav>
  </footer>
}

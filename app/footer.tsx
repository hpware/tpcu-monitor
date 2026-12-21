'use client'
import {useEffect} from 'react'
import {useRouter} from 'next/navigation'

export default function Footer({loggedIn}:{loggedIn:boolean}){
  const router=useRouter()
  useEffect(()=>{
    const timer=setInterval(()=>router.refresh(),60000)
    return ()=>clearInterval(timer)
  },[router])
  return <footer><span>非官方監測 · 每分鐘更新</span><a href="/feed/rss">RSS</a><a href="/feed/json">JSON</a><nav><a href="/admin">管理</a>{!loggedIn && <a href="/admin/login">登入</a>}</nav></footer>
}

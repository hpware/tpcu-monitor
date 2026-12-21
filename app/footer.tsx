'use client'
import {useEffect} from 'react'
import {useRouter} from 'next/navigation'

export default function Footer(){
  const router=useRouter()
  useEffect(()=>{
    const timer=setInterval(()=>router.refresh(),60000)
    return ()=>clearInterval(timer)
  },[router])
  return <footer><span>非官方監測 · 每分鐘更新</span><a href="/feed/rss">RSS</a><a href="/feed/json">JSON</a><a href="/admin">管理</a></footer>
}

'use client'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import {toast} from 'sonner'
import {every,intervals} from '../../lib/interval'

export default function CheckInterval({minutes}:{minutes:number}){
  const [value,setValue]=useState(minutes)
  const [busy,setBusy]=useState(false)
  const router=useRouter()
  useEffect(()=>setValue(minutes),[minutes])
  async function save(next:number){
    setBusy(true)
    try{
      const res=await fetch('/api/admin/interval',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({minutes:next})})
      if(!res.ok) return toast.error(res.status===401?'請重新登入':'無法更新檢查間隔。')
      setValue(next)
      router.refresh()
      toast.success('檢查間隔已改為'+every('zh-TW',next))
    }catch{toast.error('儲存失敗，請再試一次。')}
    finally{setBusy(false)}
  }
  return <label className="flex items-center gap-2">檢查間隔
    <select disabled={busy} value={value} onChange={e=>save(Number(e.target.value))}
      className="h-9 rounded-md border bg-card px-2 text-foreground">
      {intervals.map(n=><option key={n} value={n}>{every('zh-TW',n)}</option>)}
    </select>
  </label>
}

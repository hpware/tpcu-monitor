'use client'
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {toast} from 'sonner'
import {Plus} from 'lucide-react'
import {Button} from './components/ui/button'
import {Input} from './components/ui/input'
import {Card} from './components/ui/card'
import type {Section} from '../../lib/placement'

export default function AddDevice({sections}:{sections:Section[]}){
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const router=useRouter()
  if(!open) return <Button onClick={()=>setOpen(true)}><Plus/>新增裝置</Button>
  return <Card className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200 order-last w-full gap-3 p-4">
    <h2 className="font-semibold">新增裝置</h2>
    <form className="grid gap-3 text-sm sm:grid-cols-2" onSubmit={async e=>{
      e.preventDefault()
      const body=Object.fromEntries(new FormData(e.currentTarget))
      setBusy(true)
      try{
        const res=await fetch('/api/admin/devices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
        if(!res.ok){
          toast.error(res.status===401?'請重新登入':res.status===409?'裝置名稱或網址已存在。':'請確認裝置名稱、公開網址與分類。')
          return
        }
        setOpen(false)
        router.refresh()
        toast.success('已新增裝置，即將開始監測。')
      }catch{toast.error('新增失敗，請再試一次。')}
      finally{setBusy(false)}
    }}>
      <label className="grid gap-1.5">裝置名稱<Input name="name" autoFocus maxLength={80} required/></label>
      <label className="grid min-w-0 gap-1.5">狀態頁分類
        <select required className="h-9 min-w-0 rounded-md border bg-background px-2" name="group" defaultValue="">
          <option disabled value="">選擇分類</option>
          {sections.map((s,i)=><option key={s.name} value={s.name}>{i===sections.length-1?'不顯示':s.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5 sm:col-span-2">監測網址<Input type="url" name="url" maxLength={2048} placeholder="https://example.edu.tw/" required/></label>
      <p className="text-xs text-muted-foreground sm:col-span-2">僅支援公開的 HTTP 或 HTTPS 網址。名稱與網址會公開，請勿填入密碼或權杖。</p>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={()=>setOpen(false)}>取消</Button>
        <Button disabled={busy}>新增並開始監測</Button>
      </div>
    </form>
  </Card>
}

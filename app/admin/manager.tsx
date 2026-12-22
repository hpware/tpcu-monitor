'use client'
import {toast} from 'sonner'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import {ChevronDown,School,Trash2} from 'lucide-react'
import {parseRow,type Notice} from '../../lib/notices'
import type {Override} from '../../lib/types'
import {Status} from './components/status'
import {Button} from './components/ui/button'
import {Badge} from './components/ui/badge'
import {Card} from './components/ui/card'
import {Input} from './components/ui/input'
import {Textarea} from './components/ui/textarea'
import {Label} from './components/ui/label'
import {cn} from './lib/utils'
type Entry={status:string;id:string;name:string;group:string;enabled:boolean;notice:Override|null}

function Block({title,children}:{title:string;children:React.ReactNode}){
  return <section className="grid gap-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
    <h3 className="text-sm font-medium">{title}</h3>
    <div className="grid min-w-0 gap-3">{children}</div>
  </section>
}

export default function Manager({rows,reports}:{rows:Entry[];reports:Notice[]}){
  const router=useRouter()
  const [selected,setSelected]=useState('')
  useEffect(()=>{ const focusRow=()=>setSelected(location.hash.slice(1)); focusRow(); window.addEventListener('hashchange',focusRow); return ()=>window.removeEventListener('hashchange',focusRow) },[])
  const [busy,setBusy]=useState(false)
  async function call(url:string,method:string,body:object,name:string,failure:string){
    setBusy(true)
    try {
      const res=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
      if(!res.ok){toast.error(res.status===401?'登入已逾時，請重新登入。':failure);return false}
      router.refresh()
      toast.success(name+' 已更新')
      return true
    } catch {toast.error('儲存失敗，請再試一次。');return false}
    finally {setBusy(false)}
  }
  const update=(row:Entry,method:'PUT'|'DELETE'|'PATCH',fields:Record<string,unknown>={})=>
    call('/api/admin',method,{id:row.id,...fields},row.name,'請填寫原因與學校 HTTPS 公告網址。').then(ok=>{if(ok)setSelected('')})
  const report=(row:Entry,method:'POST'|'PUT'|'DELETE',body:object)=>
    call('/api/admin/notices',method,body,row.name,'請確認通報內容。')
  const unlinked=reports.filter(r=>!r.serviceId)
  return <Card className="gap-0 overflow-hidden py-0">
    <ul className="divide-y">{rows.map(row=>{
      const linked=reports.filter(r=>r.serviceId===row.id)
      const open=selected===row.id
      return <li key={row.id} id={row.id} className="target:bg-sky-50/40">
        <button aria-expanded={open} disabled={busy} onClick={()=>setSelected(open?'':row.id)}
          className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2 px-3 py-3 sm:gap-x-4 sm:px-5 text-left transition-colors hover:bg-muted/60 disabled:cursor-wait">
          <Status state={row.status}/>
          <span className="min-w-0"><span className="block wrap-anywhere text-sm font-medium">{row.name}</span><span className="block truncate text-xs text-muted-foreground">{row.group}</span></span>
          {linked.length>0 ? <Badge variant="outline" className="border-sky-200 bg-sky-50 font-normal text-sky-700"><School/><span className="max-sm:sr-only">學校已通報</span></Badge> : <span/>}
          <ChevronDown aria-hidden="true" className={cn('size-4 text-muted-foreground transition-transform',open && 'rotate-180')}/>
        </button>
        {open && <div className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200 divide-y border-t bg-muted/30 px-5 py-5">
          <Block title="監測">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">停用後將停止檢查，並從狀態頁與訂閱移除。</p>
              <Button variant="outline" size="sm" disabled={busy} onClick={()=>update(row,'PATCH',{enabled:!row.enabled})}>{row.enabled?'停用監測':'啟用監測'}</Button>
            </div>
          </Block>
          {row.enabled && <Block title="學校已通報">
            {linked.map(n=><div key={n.id} className="flex items-start justify-between gap-3 rounded-md border bg-card p-3">
              <div className="min-w-0 wrap-anywhere text-sm">
                {(n.host||n.ip) && <p className="font-medium">{n.host}{n.ip && <code className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs font-normal">{n.ip}</code>}</p>}
                {(n.time||n.reason||n.action) && <p className="text-muted-foreground">{[n.time?.replace('T',' '),n.reason,n.action].filter(Boolean).join(' · ')}</p>}
                {n.detail && <p className="mt-1 break-words">{n.detail}</p>}
                {!n.host && !n.ip && !n.detail && <p className="text-muted-foreground">已標記</p>}
              </div>
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={()=>report(row,'DELETE',{id:n.id})}><Trash2/>移除</Button>
            </div>)}
            {!linked.length && <form className="grid gap-2" onSubmit={e=>{e.preventDefault();const text=String(new FormData(e.currentTarget).get('text')??'').trim();void report(row,'POST',text?{serviceId:row.id,...parseRow(text)}:{serviceId:row.id})}}>
              <Label htmlFor={row.id+'-report'} className="text-muted-foreground">貼上學校通報內容（選填）</Label>
              <Textarea id={row.id+'-report'} name="text" rows={2} placeholder="以 Tab 分隔的單筆紀錄" className="bg-card"/>
              <p className="text-xs text-muted-foreground">通報內容（含 IP）會公開顯示，監測仍會繼續。</p>
              <div className="flex justify-end"><Button size="sm" disabled={busy}><School/>標記為學校已通報</Button></div>
            </form>}
            {!linked.length && unlinked.length>0 && <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void report(row,'PUT',{id:Number(new FormData(e.currentTarget).get('id')),serviceId:row.id})}}>
              <div className="grid min-w-0 flex-1 gap-2">
                <Label htmlFor={row.id+'-link'} className="text-muted-foreground">或連結既有通報</Label>
                <select id={row.id+'-link'} name="id" required defaultValue="" className="h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <option value="" disabled>選擇通報</option>
                  {unlinked.map(n=><option key={n.id} value={n.id}>{[n.host,n.ip,n.time?.replace('T',' ')].filter(Boolean).join(' · ')}</option>)}
                </select>
              </div>
              <Button variant="outline" size="sm" className="h-9" disabled={busy}>連結</Button>
            </form>}
          </Block>}
          {row.enabled && <Block title="停機與封鎖公告">
            <form className="grid gap-3" onSubmit={e=>{e.preventDefault();void update(row,'PUT',Object.fromEntries(new FormData(e.currentTarget)))}}>
              <label className="grid gap-2 text-sm">公告類型<select name="kind" defaultValue={row.notice?.kind??"offline"} className="h-9 w-full rounded-md border bg-card px-3"><option value="offline">公告停機</option><option value="blocked">公告封鎖</option></select></label>
              <div className="grid gap-2"><Label htmlFor={row.id+'-reason'}>公告原因</Label><Textarea id={row.id+'-reason'} required rows={3} maxLength={500} name="reason" defaultValue={row.notice?.reason} className="bg-card"/></div>
              <div className="grid gap-2"><Label htmlFor={row.id+'-source'}>學校公告網址</Label><Input id={row.id+'-source'} required type="url" name="source" placeholder="https://" defaultValue={row.notice?.source} className="bg-card"/></div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-xs text-muted-foreground">兩種公告都會暫停監測，直到手動解除。</p>
                {row.notice && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={()=>update(row,'DELETE')}>解除公告並恢復檢查</Button>}
                <Button size="sm" disabled={busy}>{row.notice?'更新公告':'發布公告'}</Button>
              </div>
            </form>
          </Block>}
        </div>}
      </li>})}</ul>
  </Card>
}

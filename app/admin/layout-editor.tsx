'use client'
import {useState,type ComponentProps} from 'react'
import {useRouter} from 'next/navigation'
import {ArrowUp,ArrowDown,ListOrdered,Plus,Trash2} from 'lucide-react'
import {toast} from 'sonner'
import type {Section} from '../../lib/placement'
import {Button} from './components/ui/button'
import {Input} from './components/ui/input'
import {Card} from './components/ui/card'
import Manager from './manager'

type Layout={revision:number;sections:Section[]}
function Arrows({name,index,count,move}:{name:string;index:number;count:number;move:(delta:number)=>void}){
  return <div className="flex">
    <Button variant="ghost" size="icon" aria-label={'上移 '+name} disabled={index===0} onClick={()=>move(-1)}><ArrowUp/></Button>
    <Button variant="ghost" size="icon" aria-label={'下移 '+name} disabled={index===count-1} onClick={()=>move(1)}><ArrowDown/></Button>
  </div>
}
function swap<T,>(list:T[],i:number,d:number){
  const copy=list.slice()
  copy[i]=list[i+d]
  copy[i+d]=list[i]
  return copy
}

export default function LayoutEditor({layout,defaults,...manager}:ComponentProps<typeof Manager>&{layout:Layout;defaults:string[]}){
  const [draft,setDraft]=useState<Layout|null>(null)
  const [busy,setBusy]=useState(false)
  const router=useRouter()
  if(!draft) return <>
    <div className="mb-3 flex justify-end"><Button variant="outline" onClick={()=>setDraft(layout)}><ListOrdered/>編排狀態頁</Button></div>
    <Manager {...manager}/>
  </>
  const {sections,revision}=draft
  const change=(sections:Section[])=>setDraft({sections,revision})
  const hidden=sections.at(-1)!.name
  const label=(name:string)=>name===hidden?'不顯示':name
  function move(id:string,target:string){
    change(sections.map(s=>({...s,ids:s.name===target?[...s.ids,id]:s.ids.filter(v=>v!==id)})))
  }
  async function save(){
    setBusy(true)
    try{
      const res=await fetch('/api/admin/layout',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
      if(!res.ok) return toast.error(res.status===409?'其他管理者已更新編排，請重新整理。':res.status===401?'請重新登入':'無法儲存編排。')
      router.refresh()
      setDraft(null)
      toast.success('狀態頁編排已更新')
    }catch{toast.error('儲存失敗，請再試一次。')}
    finally{setBusy(false)}
  }
  return <fieldset disabled={busy} className="grid min-w-0 gap-4">
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-background py-2">
      <h2 className="font-medium">編排狀態頁</h2>
      <div className="flex gap-2"><Button variant="ghost" onClick={()=>setDraft(null)}>取消</Button><Button onClick={save}>儲存編排</Button></div>
    </div>
    <p className="text-sm text-muted-foreground">選擇分類移動服務，用箭頭調整順序。「不顯示」只隱藏狀態頁項目，不會停用監測。空分類與已停用的服務不會顯示。</p>
    <form className="flex gap-2" onSubmit={e=>{
      e.preventDefault()
      const name=String(new FormData(e.currentTarget).get('name')).trim()
      if(!name||name==='不顯示'||sections.some(s=>s.name===name)) return toast.error('請輸入不重複的分類名稱。')
      change([...sections.slice(0,-1),{name,ids:[]},sections.at(-1)!])
      e.currentTarget.reset()
    }}>
      <Input aria-label="新分類名稱" placeholder="新分類名稱" required maxLength={40} name="name"/>
      <Button variant="outline"><Plus/>新增分類</Button>
    </form>
    {sections.map(({name,ids},i)=><Card key={name} className="gap-0 overflow-hidden py-0">
      <div className="flex min-h-12 items-center gap-2 bg-muted/60 px-3">
        <h3 className="mr-auto wrap-anywhere text-sm font-semibold">{label(name)}</h3>
        {!ids.length && !defaults.includes(name) && <Button variant="ghost" size="icon" aria-label={'移除 '+name} onClick={()=>change(sections.filter(s=>s.name!==name))}><Trash2/></Button>}
        {name!==hidden && <Arrows name={name} index={i} count={sections.length-1} move={d=>change(swap(sections,i,d))}/>}
      </div>
      <ul className="divide-y">{ids.map((id,j)=>{
        const row=manager.rows.find(r=>r.id===id)!
        return <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <span className="col-span-2 mb-1 sm:col-span-1 sm:mb-0">{row.name}{!row.enabled && '（已停用）'}</span>
          <select className="h-9 w-full min-w-0 rounded-md border bg-card px-2" aria-label={row.name+' 分類'} value={name} onChange={e=>move(id,e.target.value)}>
            {sections.map(s=><option key={s.name} value={s.name}>{label(s.name)}</option>)}
          </select>
          <Arrows name={row.name} index={j} count={ids.length} move={d=>change(sections.map(s=>s.name===name?{name,ids:swap(ids,j,d)}:s))}/>
        </li>
      })}</ul>
    </Card>)}
  </fieldset>
}

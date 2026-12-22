'use client'
import {useEffect,useState,type ComponentProps} from 'react'
import {useRouter} from 'next/navigation'
import {ArrowLeft,ArrowUp,ArrowDown,Pencil,Plus,Settings2,Trash2} from 'lucide-react'
import {toast} from 'sonner'
import type {Section} from '../../lib/placement'
import {defaultIcon} from '../../lib/category-icons'
import {CategoryIcon,categoryIcons,iconNames} from '../category-icons'
import {Button} from './components/ui/button'
import {Input} from './components/ui/input'
import {Card} from './components/ui/card'
import {Status} from './components/status'
import Manager from './manager'
import AddDevice from './add-device'

type Layout={revision:number;sections:Section[]}
type Edit={name:string;action:'rename'|'delete'|'icon'}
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

export default function LayoutEditor({layout,...manager}:ComponentProps<typeof Manager>&{layout:Layout}){
  const [draft,setDraft]=useState<Layout|null>(null)
  const [edit,setEdit]=useState<Edit|null>(null)
  const [busy,setBusy]=useState(false)
  const [settings,setSettings]=useState(false)
  const router=useRouter()
  const conflict=!!draft && draft.revision!==layout.revision
  useEffect(()=>{
    const sync=()=>setSettings(manager.rows.some(r=>r.id===location.hash.slice(1)))
    sync()
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[manager.rows.map(row=>row.id).join(',')])
  useEffect(()=>{
    if(settings && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'})
  },[settings])

  if(settings) return <>
    <div className="mb-3 flex flex-wrap justify-between gap-2">
      <Button variant="outline" onClick={()=>{history.replaceState(null,'',location.pathname+location.search);setSettings(false)}}><ArrowLeft/>返回編排</Button>
      <AddDevice sections={layout.sections}/>
    </div>
    <Manager {...manager}/>
  </>

  const {sections,revision}=draft??layout
  const change=(sections:Section[])=>setDraft({sections,revision})
  const hidden=sections.at(-1)!.name
  const label=(name:string)=>name===hidden?'不顯示':name
  function move(id:string,target:string){
    change(sections.map(s=>({...s,ids:s.name===target?[...s.ids,id]:s.ids.filter(v=>v!==id)})))
  }
  function apply(name:string,value:string){
    if(edit?.action==='rename'){
      const next=value.trim()
      if(!next || next==='不顯示' || sections.some(s=>s.name===next && s.name!==name)){
        return toast.error('請輸入不重複的分類名稱。')
      }
      change(sections.map(s=>s.name===name?{...s,name:next}:s))
    }else if(edit?.action==='delete'){
      const ids=sections.find(s=>s.name===name)!.ids
      if(ids.length && !sections.some(s=>s.name!==name && s.name===value)) return toast.error('請選擇服務要移至的分類。')
      change(sections.filter(s=>s.name!==name).map(s=>s.name===value?{...s,ids:[...s.ids,...ids]}:s))
    }
    setEdit(null)
  }
  function cancel(){
    setEdit(null)
    setDraft(null)
  }
  async function save(){
    setBusy(true)
    try{
      const res=await fetch('/api/admin/layout',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
      if(!res.ok) return toast.error(res.status===409?'其他管理者已更新編排，請重新整理。':res.status===401?'請重新登入':'無法儲存編排。')
      cancel()
      router.refresh()
      toast.success('狀態頁編排已更新')
    }catch{toast.error('儲存失敗，請再試一次。')}
    finally{setBusy(false)}
  }
  return <fieldset disabled={busy} className="grid min-w-0 gap-4">
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-end gap-2 bg-background py-2">
      <h2 className="mr-auto font-medium">狀態頁編排</h2>
      {draft ? <>
        <Button variant="ghost" onClick={cancel}>取消</Button>
        <Button disabled={conflict || (!!edit && edit.action!=='icon')} onClick={save}>儲存編排</Button>
      </> : <>
        <Button variant="outline" onClick={()=>setSettings(true)}><Settings2/>服務設定</Button>
        <AddDevice sections={layout.sections}/>
      </>}
    </div>
    {conflict && <p role="alert" className="text-sm text-destructive">編排已在其他地方更新。已保留你的草稿，按「取消」載入最新編排。</p>}
    <p className="text-sm text-muted-foreground">「不顯示」只隱藏狀態頁項目，不會停用監測。空分類與已停用的服務不會顯示。</p>
    <form className="flex gap-2" onSubmit={e=>{
      e.preventDefault()
      const name=String(new FormData(e.currentTarget).get('name')).trim()
      if(!name||name==='不顯示'||sections.some(s=>s.name===name)) return toast.error('請輸入不重複的分類名稱。')
      change([...sections.slice(0,-1),{name,ids:[],icon:defaultIcon(name)},sections.at(-1)!])
      e.currentTarget.reset()
    }}>
      <Input aria-label="新分類名稱" placeholder="新分類名稱" required maxLength={40} name="name"/>
      <Button variant="outline"><Plus/>新增分類</Button>
    </form>
    {sections.map(({name,ids,icon},i)=><Card key={name} className="gap-0 overflow-hidden py-0">
      <div className="flex min-h-12 items-center gap-1 bg-muted/60 px-3">
        {name!==hidden && <Button variant="ghost" size="icon" title="變更圖示" aria-label={'變更 '+name+' 的圖示'}
          aria-expanded={edit?.name===name && edit.action==='icon'}
          onClick={()=>setEdit(edit?.name===name && edit.action==='icon'?null:{name,action:'icon'})}>
          <CategoryIcon name={icon}/>
        </Button>}
        <h3 className="mr-auto wrap-anywhere text-sm font-semibold">{label(name)}</h3>
        {name!==hidden && <>
          <Button variant="ghost" size="icon" title="重新命名" aria-label={'重新命名 '+name} onClick={()=>setEdit({name,action:'rename'})}><Pencil/></Button>
          <Button variant="ghost" size="icon" title="刪除分類" aria-label={'刪除分類 '+name} onClick={()=>setEdit({name,action:'delete'})}><Trash2/></Button>
          <Arrows name={name} index={i} count={sections.length-1} move={d=>change(swap(sections,i,d))}/>
        </>}
      </div>
      {edit?.name===name && edit.action==='icon' && <fieldset className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200 border-t p-3" onKeyDown={e=>{if(e.key==='Escape')setEdit(null)}}>
        <legend className="sr-only">{name} 的圖示</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1">
          {iconNames.map(key=>{
            const [Icon,text]=categoryIcons[key]
            return <label key={key} title={text}
              className="grid h-11 cursor-pointer place-items-center rounded-md border border-transparent text-muted-foreground hover:bg-muted has-checked:border-primary has-checked:bg-primary/10 has-checked:text-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
              <input type="radio" className="sr-only" name={'icon-'+name} value={key} checked={(icon??defaultIcon(name))===key}
                onChange={()=>change(sections.map(s=>s.name===name?{...s,icon:key}:s))}/>
              <Icon aria-hidden="true" className="size-5"/>
              <span className="sr-only">{text}</span>
            </label>
          })}
        </div>
      </fieldset>}
      {edit?.name===name && edit.action!=='icon' && <form key={edit.action} className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200 flex flex-wrap items-center gap-2 border-t p-3 text-sm"
        onKeyDown={e=>{if(e.key==='Escape')setEdit(null)}}
        onSubmit={e=>{
          e.preventDefault()
          apply(name,String(new FormData(e.currentTarget).get('value')??''))
        }}>
        {edit.action==='rename' ?
          <Input autoFocus onFocus={e=>e.target.select()} className="min-w-36 flex-1" aria-label="分類名稱" name="value" required maxLength={40} defaultValue={name}/> :
          ids.length ? <label className="flex min-w-0 flex-1 basis-56 flex-wrap items-center gap-2">
            將 {ids.length} 項服務移至
            <select required name="value" defaultValue="" className="h-9 min-w-0 flex-1 rounded-md border bg-card px-2">
              <option value="" disabled>選擇分類</option>
              {sections.filter(s=>s.name!==name).map(s=><option key={s.name} value={s.name}>{label(s.name)}</option>)}
            </select>
          </label> : <span className="mr-auto">刪除此空分類？</span>}
        <Button type="button" variant="ghost" onClick={()=>setEdit(null)}>取消</Button>
        <Button type="submit" variant={edit.action==='rename'?'default':'destructive'}>
          {edit.action==='rename'?'確認名稱':ids.length?'移動並刪除':'刪除分類'}
        </Button>
      </form>}
      <ul className="divide-y">{ids.map((id,j)=>{
        const row=manager.rows.find(r=>r.id===id)
        if(!row) return null
        return <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)_12rem_auto_auto]">
          <Status state={row.status}/>
          <span className="min-w-0 wrap-anywhere">{row.name}</span>
          <Button asChild variant="ghost" size="icon" title="服務設定" className="justify-self-end sm:order-last">
            <a href={'#'+id} aria-label={'服務設定 '+row.name}><Settings2/></a>
          </Button>
          <select className="col-span-2 h-9 w-full min-w-0 rounded-md border bg-card px-2 sm:col-span-1" aria-label={row.name+' 分類'} value={name} onChange={e=>move(id,e.target.value)}>
            {sections.map(s=><option key={s.name} value={s.name}>{label(s.name)}</option>)}
          </select>
          <Arrows name={row.name} index={j} count={ids.length} move={d=>change(sections.map(s=>s.name===name?{...s,ids:swap(ids,j,d)}:s))}/>
        </li>
      })}</ul>
    </Card>)}
  </fieldset>
}

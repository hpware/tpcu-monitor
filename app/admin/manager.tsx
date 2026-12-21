'use client'
import {toast} from 'sonner'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import type {Override} from '../../lib/types'
type Entry={status:string;id:string;name:string;group:string;enabled:boolean;notice:Override|null}

export default function Manager({rows}:{rows:Entry[]}){
  const router=useRouter()
  const [selected,setSelected]=useState('')
  useEffect(()=>{ const focusRow=()=>setSelected(location.hash.slice(1)); focusRow(); window.addEventListener('hashchange',focusRow); return ()=>window.removeEventListener('hashchange',focusRow) },[])
  const [busy,setBusy]=useState(false)
  async function update(row:Entry, method:'PUT'|'DELETE'|'PATCH',fields:Record<string,unknown>={}){
    setBusy(true)
    try {
      const res=await fetch('/api/admin',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,...fields})})
      if(!res.ok){toast.error(res.status===401?'登入已逾時，請重新登入。':'請填寫原因與學校 HTTPS 公告網址。');return}
      router.refresh()
      setSelected('')
      toast.success(row.name+' 已更新')
    } catch {toast.error('儲存失敗，請再試一次。')}
    finally {setBusy(false)}
  }
  return <>
    <ul>{rows.map(row=><li key={row.id} id={row.id}>
      <button className="pick" aria-expanded={selected===row.id} disabled={busy} onClick={()=>{setSelected(selected===row.id?'':row.id);}}>
        {row.name}<small>{row.status} {selected===row.id?'−':'＋'}</small>
      </button>
      {selected===row.id && <div className="editor">
        <small>{row.group} · 停用後將停止檢查，並從狀態頁與訂閱移除。</small>
        <button disabled={busy} onClick={()=>update(row,'PATCH',{enabled:!row.enabled})}>{row.enabled?'停用監測':'啟用監測'}</button>
        {row.enabled && <form onSubmit={e=>{e.preventDefault();void update(row,'PUT',Object.fromEntries(new FormData(e.currentTarget)))}}>
          <label>停機原因<textarea required maxLength={500} name="reason" defaultValue={row.notice?.reason}/></label>
          <label>學校公告網址<input required type="url" name="source" defaultValue={row.notice?.source}/></label>
          <small>公告會持續顯示，直到手動解除。</small>
          <button disabled={busy}>{row.notice?'更新公告':'發布停機公告'}</button>
          {row.notice && <button disabled={busy} type="button" onClick={()=>update(row,'DELETE')}>解除公告並恢復檢查</button>}
        </form>}
      </div>}
    </li>)}</ul>
  </>
}

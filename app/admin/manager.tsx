'use client'
import {translator,type Locale} from '../../lib/i18n'
import {toast} from 'sonner'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import type {Override} from '../../lib/types'
type Entry={status:string;id:string;name:string;group:string;enabled:boolean;notice:Override|null}

export default function Manager({locale,rows}:{locale:Locale;rows:Entry[]}){
  const t=translator(locale)
  const router=useRouter()
  const [selected,setSelected]=useState('')
  useEffect(()=>{ const focusRow=()=>setSelected(location.hash.slice(1)); focusRow(); window.addEventListener('hashchange',focusRow); return ()=>window.removeEventListener('hashchange',focusRow) },[])
  const [busy,setBusy]=useState(false)
  async function update(row:Entry, method:'PUT'|'DELETE'|'PATCH',fields:Record<string,unknown>={}){
    setBusy(true)
    try {
      const res=await fetch('/api/admin',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,...fields})})
      if(!res.ok){toast.error(t(res.status===401?'登入已逾時，請重新登入。':'請填寫原因與學校 HTTPS 公告網址。'));return}
      router.refresh()
      setSelected('')
      toast.success(t(row.name)+t(' 已更新'))
    } catch {toast.error(t('儲存失敗，請再試一次。'))}
    finally {setBusy(false)}
  }
  return <>
    <ul>{rows.map(row=><li key={row.id} id={row.id}>
      <button className="pick" aria-expanded={selected===row.id} disabled={busy} onClick={()=>{setSelected(selected===row.id?'':row.id);}}>
        {t(row.name)}<small>{t(row.status)} {selected===row.id?'−':'＋'}</small>
      </button>
      {selected===row.id && <div className="editor">
        <small>{t(row.group)} · {t('停用後將停止檢查，並從狀態頁與訂閱移除。')}</small>
        <button disabled={busy} onClick={()=>update(row,'PATCH',{enabled:!row.enabled})}>{t(row.enabled?'停用監測':'啟用監測')}</button>
        {row.enabled && <form onSubmit={e=>{e.preventDefault();void update(row,'PUT',Object.fromEntries(new FormData(e.currentTarget)))}}>
          <label>{t('停機原因')}<textarea required maxLength={500} name="reason" defaultValue={row.notice?.reason}/></label>
          <label>{t('學校公告網址')}<input required type="url" name="source" defaultValue={row.notice?.source}/></label>
          <small>{t('公告會持續顯示，直到手動解除。')}</small>
          <button disabled={busy}>{t(row.notice?'更新公告':'發布停機公告')}</button>
          {row.notice && <button disabled={busy} type="button" onClick={()=>update(row,'DELETE')}>{t('解除公告並恢復檢查')}</button>}
        </form>}
      </div>}
    </li>)}</ul>
  </>
}

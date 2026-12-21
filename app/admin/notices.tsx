'use client'
import {translator,type Locale} from '../../lib/i18n'
import {toast} from 'sonner'
import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {parseRow,type Notice} from '../../lib/notices'

export default function Notices({locale,rows,create}:{locale:Locale;rows:Notice[];create:boolean}){
  const t=translator(locale)
  const router=useRouter()
  const [draft,setDraft]=useState(parseRow(''))
  const [busy,setBusy]=useState(false)
  async function send(id?:number){
    setBusy(true)
    try{
      const res=await fetch('/api/admin/notices',{method:id?'DELETE':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(id?{id}:draft)})
      if(!res.ok){toast.error(t(res.status===401?'請重新登入':'請確認 IP、時間及各欄位內容。'));return}
      if(!id)setDraft(parseRow(''))
      toast.success(t(id?'已移除':'已發布'))
      router.refresh()
    }catch{toast.error(t('儲存失敗，請再試一次。'))}
    finally{setBusy(false)}
  }
  const labels={host:'主機',ip:'IP 位址',time:'時間（臺灣）',action:'處理方式',reason:'阻斷原因',detail:'通報內容'}
  return <section>
    {!create && !rows.length && <p>{t('目前沒有資安通報。')}</p>}
    {!create && rows.map(n=><p key={n.id}>{n.host} · {n.ip} · {n.time.replace('T',' ')} · {n.reason} · {n.action} · {n.detail} <button disabled={busy} onClick={()=>send(n.id)}>{t('移除')}</button></p>)}
    {create && (
      <form onSubmit={e=>{e.preventDefault();void send()}}>
        <label>{t('貼上以 Tab 分隔的單筆紀錄')}<textarea onPaste={e=>{e.preventDefault();setDraft(parseRow(e.clipboardData.getData('text')))}} placeholder={t('貼上後請核對下方欄位')}/></label>
        {(Object.keys(labels) as (keyof typeof draft)[]).map(key=><label key={key}>{t(labels[key])}
          {key==='detail'?<textarea rows={5} required maxLength={500} value={draft.detail} onChange={e=>setDraft({...draft,detail:e.target.value})}/>:
          <input type={key==='time'?'datetime-local':'text'} required maxLength={500} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value,...(key==='ip' && e.target.value==='120.102.7.123'?{host:'iVideo'}:{})})}/>}
        </label>)}
        <small>{t('主機、IP 與內容將公開顯示於狀態頁與訂閱。')}</small>
        <button disabled={busy}>{t('公開發布通報')}</button>
      </form>
    )}
  </section>
}

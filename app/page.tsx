import {cookies} from 'next/headers'
import {cookieName,valid} from '../lib/session'
import { title, disclaimer } from '../lib/site'
import History from './history'
import { services } from '../lib/services'
import { enabled, snapshot, notices, recoveries } from '../lib/store'
import Footer from './footer'

export const dynamic = 'force-dynamic'

export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const loggedIn=valid((await cookies()).get(cookieName)?.value)
  const {error}=await searchParams
  const rows = snapshot(services.filter(service => enabled(service.id) && service.group !== '舊校務節點'))
  const now = Date.now()
  const alerts=notices()
  const restored=recoveries().filter(e=>now-e.at<3600000)
  const items = rows.map(row => {
    const last = row.history.at(-1)
    const status = row.override ? '停機' : !last || now - last.at > 180000 ? '未知' : last.degraded ? '降級' : last.up ? '正常' : '異常'
    return { row, last, status }
  })
  const latest = Math.max(...items.map(i => i.last?.at ?? 0))
  const time = new Date(latest).toLocaleString('zh-TW', {
    timeZone:'Asia/Taipei', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  })
  const groups = [...new Set(rows.map(row => row.group))]
  const affected = new Set(items.filter(i => i.status === "異常" || i.status === "降級").map(i => i.row.group))
  groups.sort((a, b) => Number(affected.has(b)) - Number(affected.has(a)))
  const down = items.filter(i => i.status === '異常').length
  const degraded = items.filter(i => i.status === '降級').length
  const unknown = items.filter(i => i.status === '未知').length
  const pinned = items.filter(i => i.status === '停機').length
  const summary = [down && down+' 項檢查失敗', degraded && degraded+' 項降級', unknown && unknown+' 項未知', pinned && pinned+' 項公告停機'].filter(Boolean)
  return <main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
      '@context':'https://schema.org','@type':'WebPage',name:title,inLanguage:'zh-TW',description:disclaimer,
      dateModified:latest ? new Date(latest).toISOString() : undefined,
      mainEntity:{'@type':'ItemList',itemListElement:items.map(({row,status},i)=>({
        '@type':'ListItem',position:i+1,name:row.name+' · '+status
      }))}
    }).replaceAll('<',String.fromCharCode(92)+'u003c')}} />
    <header>
      <h1>TPCU 服務狀態</h1>
      <p role="status">{summary.join('、') || (rows.length ? '所有服務正常' : '尚無監測項目')}</p>
      {latest > 0 && <small>最後檢查 {time}</small>}
    </header>
    {error && <p className="disclaimer" role="alert">{error==='setup'?'尚未設定單一登入。':error==='group'?'此帳號沒有管理權限。':'登入失敗，請稍後再試。'} <a href="/">關閉</a></p>}
    <div className="legend">本站監測 · 近 24 小時 · 每格 1 小時，點選查看紀錄<div>{["正常","降級","部分異常","異常","公告停機","無資料"].map(s => <span key={s}><i data-state={s} />{s}</span>)}</div></div>
    {alerts.length>0 && <section><h2>資安通報</h2><ul>{alerts.map(n=><li key={n.id} id={'notice-'+n.id}>
      <strong>{n.host} · {n.ip}</strong> <small>{n.time.replace('T',' ')}（臺灣時間）</small>
      <p>{n.reason} · {n.action}</p><p>{n.detail}</p>
    </li>)}</ul></section>}
    {groups.map(group => <section key={group}>
      <h2>{group}</h2>
      <ul>{items.filter(i => i.row.group === group).map(({row, last, status}) =>
        <li key={row.id} id={'service-'+row.id}>
          <div className="service">
            {row.override || row.id === 'mx' ? <span>{row.name}</span> : <a href={row.url}>{row.name}</a>}
            <span className="status" data-state={status}>{status === '異常' && last?.error === '連線逾時' ? '連線逾時' : status}</span>
            <History row={row} now={now} />
          </div>
          {status === "正常" && restored.some(e=>e.id===row.id) && <small className="restored">已恢復正常</small>}
          {(status === '異常' || status === '降級') && last?.error && last.error !== '連線逾時' && <small>{last?.error}</small>}
          {row.override && <p>{row.override.reason} <a href={row.override.source}>學校公告</a></p>}
        </li>
      )}</ul>
    </section>)}
    <p className="disclaimer">{disclaimer}</p>
    <Footer loggedIn={loggedIn} />
  </main>
}

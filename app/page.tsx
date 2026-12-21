import {AlertCircle, Activity, ArrowUpRight, BookOpen, Building2, Globe, Mail, Network, type LucideIcon} from 'lucide-react'
import {cookies} from 'next/headers'
import {cookieName,valid} from '../lib/session'
import { title, disclaimer } from '../lib/site'
import History from './history'
import { services } from '../lib/services'
import { enabled, snapshot, notices, recoveries } from '../lib/store'
import Footer from './footer'

export const dynamic = 'force-dynamic'

const icons:Record<string,LucideIcon> = {
  校務行政:Building2, 校園網站:Globe, 學習資源:BookOpen, 帳號與郵件:Mail, 校園網路:Network
}

const clock = new Intl.DateTimeFormat('zh-TW', {timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})

function explain(status:string,error?:string){
  if(status==='降級') return '網站有回應，但瀏覽器可能顯示安全警告。'+(error??'')
  if(error==='連線逾時') return '本站未能在 10 秒內連上服務。'
  if(error?.includes('HTTP 503')) return '伺服器暫時無法提供服務。'+error
  if(error==='DNS 解析失敗') return '查不到服務的網路位址。'
  return error || '本站無法確認服務是否可用。'
}

export default async function Page() {
  const loggedIn=valid((await cookies()).get(cookieName)?.value)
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
  const healthy = items.filter(i => i.status === '正常')
  const attention = items.filter(i => i.status !== '正常')
  const priority = ['異常','降級','未知','停機']
  attention.sort((a,b) => priority.indexOf(a.status)-priority.indexOf(b.status))
  const sections = [...new Set(healthy.map(i => i.row.group))].map(group => ({
    group, icon: icons[group] ?? Globe, entries: healthy.filter(i => i.row.group === group)
  }))
  if (attention.length) sections.unshift({group:'異常與公告', icon:AlertCircle, entries:attention})
  const down = items.filter(i => i.status === '異常').length
  const degraded = items.filter(i => i.status === '降級').length
  const unknown = items.filter(i => i.status === '未知').length
  const pinned = items.filter(i => i.status === '停機').length
  const summary = [down && down+' 項連線異常', degraded && degraded+' 項憑證異常', unknown && unknown+' 項狀態未知'].filter(Boolean)
  const health = down ? '異常' : degraded ? '降級' : unknown || pinned===rows.length ? '未知' : '正常'
  return <main className="board">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
      '@context':'https://schema.org','@type':'WebPage',name:title,inLanguage:'zh-TW',description:disclaimer,
      dateModified:latest ? new Date(latest).toISOString() : undefined,
      mainEntity:{'@type':'ItemList',itemListElement:items.map(({row,status},i)=>({
        '@type':'ListItem',position:i+1,name:row.name+' · '+status
      }))}
    }).replaceAll('<',String.fromCharCode(92)+'u003c')}} />
    <header>
      <h1><Activity aria-hidden="true" size={27}/><span>{title}</span></h1>
      <div className="overview">
        <p role="status">
          <strong data-health={health}>{summary.join('、') || (rows.length>pinned ? '監測中的服務皆正常' : '尚無監測中的服務')}</strong>
          {pinned>0 && <span>{pinned} 項公告停機</span>}
          {attention.length>0 && healthy.length>0 && <span>{healthy.length} 項正常</span>}
        </p>
        {latest>0 && <small>最後檢查 {time}（臺灣時間）</small>}
      </div>
    </header>
    <div className="legend">
      <span>近 24 小時，每格 1 小時。點選查看紀錄。</span>
      <div>{['正常','降級','部分異常','異常','公告停機','無資料'].map(s=><span key={s}><i data-state={s}/>{s}</span>)}</div>
    </div>
    {alerts.length>0 && <a className="notice-link" href="#reports">資安通報（{alerts.length}）</a>}
    {sections.map(({group,icon:Icon,entries}) =>
      <section key={group}>
      <h2><Icon size={17} aria-hidden="true"/>{group}</h2>
      <ul>{entries.map(({row, last, status}) =>
        <li key={row.id} id={'service-'+row.id}>
          <div className="service">
            {row.override || row.id === 'mx' ? <span className="name">{row.name}</span> : <a className="name" href={row.url}>{row.name}<ArrowUpRight size={14} aria-hidden="true"/></a>}
            <span className="status" data-state={status}>{status === '異常' && last?.error === '連線逾時' ? '連線逾時' : status === '停機' ? '公告停機' : status}</span>
            <History row={row} now={now} />
          </div>
          {status === "正常" && restored.some(e=>e.id===row.id) && <small className="restored">已恢復正常</small>}
          {status === '未知' && <small>{last ? '超過 3 分鐘沒有新的檢查結果。' : '尚未取得檢查結果。'}</small>}
          {(status === '異常' || status === '降級') && last && <small>
            {explain(status,last.error)} <time dateTime={new Date(last.at).toISOString()}>（{clock.format(last.at)} 檢查）</time>
          </small>}
          {row.override && <p>{row.override.reason} <a href={row.override.source}>學校公告</a></p>}
        </li>
      )}</ul>
    </section>)}
    {alerts.length>0 && <section id="reports"><h2>資安通報</h2><ul>{alerts.map(n=><li key={n.id} id={'notice-'+n.id}>
      <strong>{n.host} · {n.ip}</strong> <small>{n.time.replace('T',' ')}（臺灣時間）</small>
      <p>{n.reason} · {n.action}</p><p>{n.detail}</p>
    </li>)}</ul></section>}

    <p className="disclaimer">{disclaimer}</p>
    <Footer loggedIn={loggedIn} />
  </main>
}

'use client'

import {useEffect,useState,type MouseEvent} from 'react'
import type {BoardData} from '../lib/board'
import {viewFromUrl,viewUrl,type View} from '../lib/view'
import {Activity, ArrowUpRight, BookOpen, Building2, Globe, Mail, Network, type LucideIcon} from 'lucide-react'
import {translator,translateError} from '../lib/i18n'
import {title,disclaimer,description} from '../lib/site'
import Language from './language'
import History from './history'
import Footer from './footer'

const icons:Record<string,LucideIcon> = {
  校務行政:Building2, 校園網站:Globe, 學習資源:BookOpen, 帳號與郵件:Mail, 校園網路:Network
}

type Snapshot={data:BoardData;loggedIn:boolean}
export default function Board({initial,snapshot,site}:{initial:View;snapshot:Snapshot;site:string|null}){
  const [{locale,month},setView]=useState(initial)
  const [{data,loggedIn},setSnapshot]=useState(snapshot)
  const {rows,now,alerts}=data
  const [staleAt,setStaleAt]=useState(0)
  const t=translator(locale)
  const canonical=site?site+'/'+(locale==='zh-TW'?'zh':locale):undefined

  function navigate(event:MouseEvent<HTMLAnchorElement>,change:Partial<View>){
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return
    event.preventDefault()
    const url=viewUrl(new URL(location.href),change)
    if(url.href===location.href) return
    setView({locale,month,...change})
    window.history.pushState(null,'',url)
  }

  useEffect(()=>{
    const restore=()=>setView(viewFromUrl(new URL(location.href),initial.locale))
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[initial.locale])

  useEffect(()=>{
    const translate=translator(locale)
    document.documentElement.lang=locale
    document.title=translate(title)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content',translate(title))
    document.querySelector('meta[property="og:description"]')?.setAttribute('content',translate(description))
    document.querySelector('meta[property="og:locale"]')?.setAttribute('content',{'zh-TW':'zh_TW',en:'en_US',vi:'vi_VN'}[locale])
    document.querySelector('meta[name="description"]')?.setAttribute('content',translate(description))
    if(canonical) document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical)
  },[locale,canonical])

  useEffect(()=>{
    const timer=setInterval(async()=>{
      try{
        const res=await fetch('/api/board',{signal:AbortSignal.timeout(15000)})
        if(!res.ok) throw new Error('Refresh failed')
        setSnapshot(await res.json())
        setStaleAt(0)
      }catch{
        setStaleAt(Date.now())
      }
    },60000)
    return ()=>clearInterval(timer)
  },[])

  const items = rows.map(row => {
    const last = row.last
    const status = row.override ? (row.override.kind==='blocked'?'公告封鎖':'停機') : !last || Math.max(now,staleAt) - last.at > 180000 ? '未知' : last.degraded ? '降級' : last.up ? '正常' : '異常'
    const label=status==='降級' ? (last?.error==='TLS 憑證已過期'?'憑證過期':'憑證異常')
      : status==='異常' && last?.error==='連線逾時'?'連線逾時':status==='停機'?'公告停機':status
    return { row, last, status, label }
  })
  const latest = Math.max(...items.map(i => i.last?.at ?? 0))
  const time = new Date(latest).toLocaleString(locale, {
    timeZone:'Asia/Taipei', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  })
  const healthy = items.filter(i => i.status === '正常').length
  const sections = [...new Set(items.map(i => i.row.group))].map(group => {
    const entries=items.filter(i=>i.row.group===group)
    const sharedWarning=entries.some(i=>i.status==='降級') ? t('憑證異常的服務仍有回應，但瀏覽器可能顯示安全警告。') : null
    return {group,icon:Object.hasOwn(icons,group)?icons[group]:Globe,entries,sharedWarning}
  })
  const down = items.filter(i => i.status === '異常').length
  const degraded = items.filter(i => i.status === '降級').length
  const unknown = items.filter(i => i.status === '未知').length
  const blocked=items.filter(i=>i.status==='公告封鎖').length
  const pinned = items.filter(i => i.status === '停機').length
  const summary = [down && down+t(' 項連線異常'), degraded && degraded+t(' 項憑證異常'), unknown && unknown+t(' 項狀態未知')].filter(Boolean)
  const health = down ? '異常' : degraded ? '降級' : unknown || pinned+blocked===rows.length ? '未知' : '正常'
  return <main className="board">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
      '@context':'https://schema.org','@type':'WebPage',name:t(title),url:canonical,inLanguage:locale,description:t(description),
      ...(site && {relatedLink:[site+'/feed/rss',site+'/api/status/summary.json']}),
      dateModified:latest ? new Date(latest).toISOString() : undefined,
      mainEntity:{'@type':'ItemList',itemListElement:items.map(({row,label},i)=>({
        '@type':'ListItem',position:i+1,name:t(row.name)+' · '+t(label),url:canonical && canonical+'#service-'+row.id
      }))}
    }).replaceAll('<',String.fromCharCode(92)+'u003c')}} />
    <header>
      <div className="heading"><h1><Activity aria-hidden="true" size={27}/><span>{t(title)}</span></h1><Language locale={locale} month={month} navigate={navigate}/></div>
      <div className="overview">
        <p role="status">
          <strong data-health={health}>{summary.join(locale!=='zh-TW'?', ':'、') || t(rows.length>pinned+blocked ? '監測中的服務皆正常' : '尚無監測中的服務')}</strong>
          {blocked>0 && <span>{blocked}{t(' 項公告封鎖')}</span>}
          {pinned>0 && <span>{pinned}{t(' 項公告停機')}</span>}
          {healthy<items.length && healthy>0 && <span>{healthy}{t(' 項正常')}</span>}
        </p>
        {latest>0 && <small>{t('最後檢查')} {time} {t('（臺灣時間）')}</small>}
      </div>
      {down>0 && <div className="down-links">
        <strong>{t('無法使用')}</strong>
        {items.filter(i=>i.status==='異常').map(({row})=><a key={row.id} href={'#service-'+row.id}>{t(row.name)}</a>)}
      </div>}
    </header>
    <div className="legend">
      <nav className="ranges" aria-label={t('歷史紀錄')}>
        <a href="?range=24h" onClick={e=>navigate(e,{month:false})} aria-current={!month?'page':undefined}>{t('24 小時')}</a>
        <a href="?range=30d" onClick={e=>navigate(e,{month:true})} aria-current={month?'page':undefined}>{t('30 天')}</a>
      </nav>
      <span>{t(month?'每格 1 天':'每格 1 小時')}</span>
      <div>{['正常','降級','部分異常','異常','公告停機',...(blocked?['公告封鎖']:[]),'無資料'].map(s=><span key={s}><i data-state={s}/>{t(s==='降級'?'憑證異常':s)}</span>)}</div>
    </div>
    {sections.map(({group,icon:Icon,entries,sharedWarning}) =>
      <section key={group}>
      <div className="section-heading">
        <h2><Icon size={17} aria-hidden="true"/>{t(group)}</h2>
        {sharedWarning && <small>{sharedWarning}</small>}
      </div>
      <ul>{entries.map(({row, last, status,label}) =>
        <li key={row.id} id={'service-'+row.id}>
          <div className="service">
            <div className="service-label">
              {row.override || row.id === 'mx' ? <span className="name">{t(row.name)}</span> : <a className="name" href={row.url}>{t(row.name)}<ArrowUpRight size={14} aria-hidden="true"/></a>}
              {row.id==='siw' && <small>{t('主要入口')}</small>}
              {status === '未知' && <small>{t(last ? '超過 3 分鐘沒有新的檢查結果。' : '尚未取得檢查結果。')}</small>}
              {status==='異常' && last?.error && last.error!=='連線逾時' &&
                <small>{translateError(t,last.error)}</small>}
            </div>
            <span className="status" data-state={status}>{t(label)}</span>
            <History now={now} month={month} row={row} locale={locale} />
          </div>
          {alerts.filter(n=>n.serviceId===row.id).map(n=>n.detail ?
            <details className="school-report" id={'notice-'+n.id} key={n.id}>
              <summary>{t('學校已通報')}</summary>
              <p>{n.time.replace('T',' ')} · {n.host} · {n.ip}</p>
              <p>{n.reason} · {n.action}</p><p>{n.detail}</p>
            </details> :
            <small id={'notice-'+n.id} key={n.id}>{t('學校已通報')}</small>)}
          {row.override && <p>{t(row.override.reason)} <a href={row.override.source}>{t('學校公告')}</a></p>}
        </li>
      )}</ul>
    </section>)}


    <p className="disclaimer">{t(disclaimer)}</p>
    <Footer locale={locale} loggedIn={loggedIn} />
  </main>
}

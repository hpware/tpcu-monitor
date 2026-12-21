import {translator,translateError} from '../../lib/i18n'
import {getLocale} from '../../lib/locale'
import Language from '../language'
import Sidebar from './sidebar'
import {cookies} from 'next/headers'
import {notFound,redirect} from 'next/navigation'
import {ChartNoAxesCombined,MonitorCog,PlusCircle,List,ExternalLink,LogOut} from 'lucide-react'
import {Toaster} from 'sonner'
import {cookieName,valid} from '../../lib/session'
import {enabled,notices,snapshot} from '../../lib/store'
import {services} from '../../lib/services'
import Manager from './manager'
import Notices from './notices'
import './panel.css'

const sections=[
  {id:'dashboard',group:'監測系統',label:'監測總覽',icon:ChartNoAxesCombined},
  {id:'services',group:'監測系統',label:'服務管理',icon:MonitorCog},
  {id:'new',group:'資安通報',label:'新增通報',icon:PlusCircle},
  {id:'notices',group:'資安通報',label:'查看通報',icon:List},
]
export default async function Panel({section}:{section:string}){
  if(!valid((await cookies()).get(cookieName)?.value)) redirect('/')
  const locale=await getLocale()
  const t=translator(locale)
  const current=sections.find(s=>s.id===section)
  if(!current) notFound()
  const alerts=notices()
  const rows=snapshot(services,true).map(row=>{
    const last=row.history[0]
    const active=enabled(row.id)
    const status=!active?'已停用':row.override?'公告停機':!last || Date.now()-last.at>180000?'未知':last.degraded?'降級':last.up?'正常':'異常'
    return {at:last?.at,id:row.id,name:row.name,group:row.group,enabled:active,notice:row.override,status,error:last?.error}
  })
  const latest=Math.max(0,...rows.filter(r=>r.enabled).map(r=>r.at??0))
  const issues=rows.filter(r=>r.enabled && r.status!=='正常')
  return <div className="console">
    <Toaster richColors theme="dark" position="bottom-left"/>
    <Sidebar menuLabel={t('管理選單')}>
      <header><h1>{t('TPCU 監測管理')}</h1></header>
      <nav>{[...new Set(sections.map(s=>s.group))].map(group=><div key={group}>
        <h2>{t(group)}</h2>
        {sections.filter(s=>s.group===group).map(s=>
          <a key={s.id} href={'/admin/'+s.id} aria-current={section===s.id?'page':undefined}><s.icon size={17}/>{t(s.label)}</a>
        )}
      </div>)}</nav>
      <div className="exit">
        <Language locale={locale} admin/>
        <a href="/"><ExternalLink size={17}/>{t('服務狀態')}</a>
        <form method="post" action="/admin/logout"><button><LogOut size={17}/>{t('登出')}</button></form>
      </div>
    </Sidebar>
    <main className="admin">
      <h1>{t(current.label)}</h1>
      {section==='dashboard' && <>
        <div className="glance">{['正常','降級','異常','未知','公告停機','已停用'].map(label=>
          <div key={label} data-health={label}>{t(label)}<strong>{rows.filter(r=>r.status===label).length}</strong></div>
        )}</div>
        <h2>{t('需留意的服務')}</h2>
        {latest>0 && <small>{t('最後檢查')} {new Date(latest).toLocaleString(locale,{timeZone:'Asia/Taipei'})} {t('（臺灣時間）')}</small>}
        {issues.length===0 ? <p>{t(rows.some(r=>r.enabled)?'所有監測服務正常':'尚未啟用監測')}</p> :
          <ul>{issues.map(r=><li key={r.id}><a href={'/admin/services#'+r.id}>{t(r.name)}</a> · {t(r.status)}
          <small>{r.notice?t(r.notice.reason):r.status==='未知'?t('尚無近期檢查結果'):translateError(t,r.error)}</small></li>)}</ul>}
      </>}
      {section==='services' && <Manager locale={locale} rows={rows}/>}
      {(section==='new'||section==='notices') && <Notices locale={locale} create={section==='new'} rows={alerts}/>}
    </main>
  </div>
}

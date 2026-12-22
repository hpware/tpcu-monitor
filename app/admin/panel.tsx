import Sidebar from './sidebar'
import {cookies} from 'next/headers'
import {notFound,redirect} from 'next/navigation'
import {Activity,ChartNoAxesCombined,MonitorCog,School,ExternalLink,LogOut,ChevronRight,CircleCheck} from 'lucide-react'
import {Toaster} from 'sonner'
import {cookieName,valid} from '../../lib/session'
import {checkInterval,enabled,notices,snapshot} from '../../lib/store'
import {staleAfter} from '../../lib/interval'
import CheckInterval from './check-interval'
import LayoutEditor from './layout-editor'
import {arranged,placement,hidden} from '../../lib/placement'
import {timestamp} from '../../lib/view'
import {Status,states,tone} from './components/status'
import {Button} from './components/ui/button'
import {Badge} from './components/ui/badge'
import {Card,CardContent,CardHeader,CardTitle} from './components/ui/card'
import {cn} from './lib/utils'

const sections=[
  {id:'dashboard',label:'監測總覽',icon:ChartNoAxesCombined},
  {id:'services',label:'服務管理',icon:MonitorCog},
]
const item='flex h-9 w-full items-center gap-2.5 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-4'

export default async function Panel({section}:{section:string}){
  if(!valid((await cookies()).get(cookieName)?.value)) redirect('/')
  if(section==='new'||section==='notices') redirect('/admin/services')
  const current=sections.find(s=>s.id===section)
  if(!current) notFound()
  const reports=notices()
  const layout=placement()
  const minutes=checkInterval()
  const rows=snapshot(arranged(layout.sections),true).map(row=>{
    const last=row.history[0]
    const active=enabled(row.id)
    const status:typeof states[number]=!active?'已停用':row.override?(row.override.kind==='blocked'?'公告封鎖':'公告停機'):!last || Date.now()-last.at>staleAfter(minutes)?'未知':last.degraded?'降級':last.up?'正常':'異常'
    return {at:last?.at,id:row.id,name:row.name,group:row.group===hidden?'不在狀態頁顯示':row.group,enabled:active,notice:row.override,reported:reports.some(n=>n.serviceId===row.id),status,error:last?.error}
  })
  const latest=Math.max(0,...rows.filter(r=>r.enabled).map(r=>r.at??0))
  const issues=rows.filter(r=>r.enabled && r.status!=='正常').sort((a,b)=>states.indexOf(a.status)-states.indexOf(b.status))
  return <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
    <Sidebar brand={<a href="/admin" className="flex items-center gap-2 font-semibold tracking-tight"><span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground"><Activity className="size-4"/></span>TPCU 監測管理</a>}>
      <nav className="flex flex-col gap-1">{sections.map(s=>
        <a key={s.id} href={'/admin/'+s.id} aria-current={current===s?'page':undefined} className={cn(item,current===s && 'bg-accent font-medium text-foreground')}><s.icon/>{s.label}</a>
      )}</nav>
      <div className="mt-3 flex flex-col gap-1 border-t pt-3 md:mt-auto">
        <a href="/" className={item}><ExternalLink/>服務狀態</a>
        <form method="post" action="/admin/logout"><button className={item}><LogOut/>登出</button></form>
      </div>
    </Sidebar>
    <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{current.label}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {latest>0 && <p>最後檢查 <time>{timestamp(latest,'zh-TW')}</time></p>}
          <CheckInterval minutes={minutes}/>
        </div>
      </header>
      {section==='dashboard' && <div className="grid gap-6">
        <Card className="gap-0 py-0">
          <dl className="grid grid-cols-3 lg:grid-cols-7">
            {states.map(label=>{
              const count=rows.filter(r=>r.status===label).length
              return <div key={label} className="px-2 py-3.5 sm:px-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('size-1.5 rounded-full',tone[label].dot)}/>{label}</dt>
                <dd className={cn('mt-1 text-2xl font-semibold',count===0 && 'text-muted-foreground/50')}>{count}</dd>
              </div>
            })}
          </dl>
        </Card>
        <Card className="gap-0 py-0">
          <CardHeader className="flex items-center gap-2 border-b px-5 py-4 [.border-b]:pb-4">
            <CardTitle>需留意的服務</CardTitle>
            {issues.length>0 && <Badge variant="secondary">{issues.length}</Badge>}
          </CardHeader>
          <CardContent className="px-0">
            {issues.length===0 ? <p className="flex items-center gap-2 px-5 py-8 text-sm text-muted-foreground"><CircleCheck className="size-4 text-emerald-600"/>{rows.some(r=>r.enabled)?'所有監測服務正常':'尚未啟用監測'}</p> :
            <ul className="divide-y">{issues.map(r=><li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-3 sm:gap-x-4 sm:px-5">
              <Status state={r.status}/>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">{r.name}{r.reported && <Badge variant="outline" className="font-normal text-sky-700 border-sky-200 bg-sky-50"><School/>學校已通報</Badge>}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{r.notice?r.notice.reason:r.status==='未知'?'尚無近期檢查結果':r.error}</p>
              </div>
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground"><a aria-label={'處理 '+r.name} href={'/admin/services#'+r.id}>處理<ChevronRight/></a></Button>
            </li>)}</ul>}
          </CardContent>
        </Card>
      </div>}
      {section==='services' && <LayoutEditor layout={layout} rows={rows} reports={reports}/>}
    </main>
    <Toaster richColors position="bottom-left"/>
  </div>
}

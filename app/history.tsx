import {translator,translateError,type Locale} from '../lib/i18n'
import {staleMinutes} from '../lib/interval'
import {timestamp} from '../lib/view'
import {daily,hourlyTotals} from '../lib/history'
import {useState} from 'react'
import type {BoardData} from '../lib/board'
import './history.css'

const clock = new Intl.DateTimeFormat('zh-TW', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Taipei'
})

export default function History({row,locale,month,now,status,minutes}:{status:string;minutes:number;now:number;month:boolean;row:BoardData['rows'][number];locale:Locale}) {
  // Mount the table before the row opens and keep it, so both directions animate at full height.
  const [open,setOpen]=useState(false)
  const t=translator(locale)
  const last = row.last
  const calendar=new Intl.DateTimeFormat(locale,{month:'numeric',day:'numeric',timeZone:'Asia/Taipei'})
  const bins = (month?daily(row,now,row.days):hourlyTotals(row,now,row.hours)).map(bin => {
    const range = month?calendar.format(bin.from):clock.format(bin.from) + '–' + clock.format(bin.to)
    const state=bin.state==='降級'?'憑證異常':bin.state
    const measured = bin.up + bin.down + bin.degraded > 0
    const counts = !measured ? '' : locale!=='zh-TW' ? ` (${t('正常')} ${bin.up}, ${t('憑證異常')} ${bin.degraded}, ${t('異常')} ${bin.down})` : `（正常 ${bin.up} 次，憑證異常 ${bin.degraded} 次，異常 ${bin.down} 次）`
    return {...bin, status:t(state), range, measured, label: range + ' ' + t(state) + counts}
  })
  const name = t(row.name) + ' ' + t(month?'過去 30 天紀錄':'過去 24 小時紀錄')
  return <details onToggle={e=>{if(e.currentTarget.open)setOpen(true)}} className="history" data-month={month}>
    <summary aria-label={name} onClick={()=>setOpen(true)}>
      {bins.map((bin, i) => <i key={i} aria-hidden="true" data-state={bin.state} title={bin.label} />)}
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </summary>
    {row.override && <p className="history-note">{t(row.override.reason)} <a href={row.override.source}>{t('學校公告')}</a></p>}
    {status==='未知' && <p className="history-note">{t(last?'超過 {n} 分鐘沒有新的檢查結果。':'尚未取得檢查結果。').replace('{n}',String(staleMinutes(minutes)))}</p>}
    {(status==='降級'||status==='異常') && last?.error && <p className="history-note">{translateError(t,last.error)}</p>}
    {open && <div className="history-scroll" role="region" aria-label={name} tabIndex={0}>
      <table aria-label={name + t('（各時段檢查次數）')}>
        {last && <caption>{t('最後檢查')} <time dateTime={new Date(last.at).toISOString()}>
          {timestamp(last.at,locale)}
        </time> {t('（臺灣時間）')}</caption>}
        <thead><tr>
          <th scope="col">{t('臺灣時間')}</th><th scope="col">{t('狀態')}</th>
          <th scope="col">{t('正常')}</th><th scope="col">{t('憑證異常')}</th><th scope="col">{t('異常')}</th>
        </tr></thead>
        <tbody>{bins.toReversed().map((bin, i) =>
          <tr key={i}>
            <th scope="row">{bin.range}</th>
            <td><i aria-hidden="true" data-state={bin.state} />{bin.status}</td>
            <td>{bin.measured ? bin.up : '—'}</td>
            <td>{bin.measured ? bin.degraded : '—'}</td>
            <td>{bin.measured ? bin.down : '—'}</td>
          </tr>
        )}</tbody>
      </table>
    </div>}
  </details>
}

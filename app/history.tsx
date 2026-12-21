import { hourly } from '../lib/history'
import type { Row } from '../lib/types'

const clock = new Intl.DateTimeFormat('zh-TW', {
  hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone:'Asia/Taipei'
})

export default function History({row, now}:{row:Row, now:number}) {
  const bins = hourly(row, now)
  const labels = bins.map(b => {
    const range = clock.format(b.from) + '–' + clock.format(b.to)
    const counts = b.up + b.down + b.degraded ? `（正常 ${b.up} 次，降級 ${b.degraded} 次，異常 ${b.down} 次）` : ''
    return range + ' ' + b.state + counts
  })
  return <details>
    <summary aria-label={row.name + ' 過去 24 小時紀錄'}>
      {bins.map((b,i) => <i key={i} data-state={b.state} title={labels[i]} />)}
    </summary>
    <div className="hours">
      {labels.toReversed().map(label => <div key={label}>{label}</div>)}
    </div>
  </details>
}

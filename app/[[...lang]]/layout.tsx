import '../globals.css'
import {pageLocale,type PageProps} from '../../lib/locale'
import {translator} from '../../lib/i18n'
import {title,description as summary} from '../../lib/site'
import {origin} from '../../lib/session'
export async function generateMetadata({params}:PageProps){
  const locale=await pageLocale(params)
  const t=translator(locale)
  const url=origin()
  const description=t(summary)
  return {title:t(title),description,robots:{index:!!url && process.env.ALLOW_INDEXING==='true',follow:true},
    openGraph:{title:t(title),description,locale:{en:'en_US',vi:'vi_VN','zh-TW':'zh_TW'}[locale],type:'website'},
    ...(url && {metadataBase:new URL(url),alternates:{canonical:locale==='zh-TW'?'/zh':'/'+locale,languages:{'zh-TW':'/zh',en:'/en',vi:'/vi','x-default':'/'},types:{
      'application/rss+xml':'/feed/rss','application/atom+xml':'/feed/atom','application/json':'/api/status/summary.json'
    }}})}
}
export default async function Layout({children,params}:PageProps & {children:React.ReactNode}) {
  return <html lang={await pageLocale(params)}>
    <head>
      <script defer src="https://data.yuanhau.com/script.js" data-website-id="698c25ee-9f5e-451c-a0c9-3473c9e65b43"></script>
    </head>
    <body>{children}</body>
  </html>
}

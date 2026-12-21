import './globals.css'
import {getLocale} from '../lib/locale'
import {translator} from '../lib/i18n'
import {title} from '../lib/site'
import {origin} from '../lib/session'
export async function generateMetadata(){
  const locale=await getLocale()
  const t=translator(locale)
  const url=origin()
  const description=t('臺北城市科技大學非官方連線監測。查看校務系統、電子郵件與學習資源近 24 小時的檢查結果及停機公告。')
  return {title:t(title),description,robots:{index:!!url && process.env.ALLOW_INDEXING==='true',follow:true},
    openGraph:{title:t(title),description,locale:locale==='en'?'en_US':'zh_TW',type:'website'},
    ...(url && {metadataBase:new URL(url),alternates:{canonical:url,types:{
      'application/rss+xml':'/feed/rss','application/atom+xml':'/feed/atom','application/json':'/api/status/summary.json'
    }}})}
}
export default async function Layout({children}:{children:React.ReactNode}) {
  return <html lang={await getLocale()}><body>{children}</body></html>
}

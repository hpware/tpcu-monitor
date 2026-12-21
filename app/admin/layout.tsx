import '../globals.css'
import {getLocale} from '../../lib/locale'
import {translator} from '../../lib/i18n'

export async function generateMetadata(){
  const t=translator(await getLocale())
  return {title:t('監測管理'),robots:{index:false,follow:false}}
}
export default async function AdminLayout({children}:{children:React.ReactNode}){
  return <html lang={await getLocale()}><body>{children}</body></html>
}

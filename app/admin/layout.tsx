import './admin.css'

export const metadata={title:'監測管理',robots:{index:false,follow:false}}
export default function AdminLayout({children}:{children:React.ReactNode}){
  return <html lang="zh-TW"><body>{children}</body></html>
}

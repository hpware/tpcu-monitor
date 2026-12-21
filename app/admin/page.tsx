import Notices from './notices'
import {notices} from '../../lib/store'
import {cookies} from 'next/headers'
import {cookieName,origin,valid} from '../../lib/session'
import {enabled,overridden} from '../../lib/store'
import {services} from '../../lib/services'
import Manager from './manager'

export const metadata={title:'監測管理',robots:{index:false,follow:false}}
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string}>}){
  const loggedIn=valid((await cookies()).get(cookieName)?.value)
  const {error}=await searchParams
  return <main className="admin">
    <a href="/">返回服務狀態</a>
    <h1>監測管理</h1>
    {!origin() ? <p>尚未設定單一登入。設定完成前，管理功能暫停使用。</p> :
     !loggedIn ? <>
       {error && <p role="alert">{error==='group'?'此帳號沒有管理權限。':'登入失敗，請確認單一登入設定。'}</p>}
       <a href="/admin/login">使用 sso2.yhw.tw 登入</a>
     </> : <>
       <form action="/admin/logout" method="post"><button>登出</button></form>
       <Notices rows={notices()}/>
       <h2>服務監測</h2>
       <Manager rows={services.map(({id,name,group})=>({id,name,group,enabled:enabled(id),notice:overridden(id)}))}/>
     </>}
  </main>
}

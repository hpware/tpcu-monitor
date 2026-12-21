import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {cookieName,valid} from '../../lib/session'
import {enabled,notices,overridden} from '../../lib/store'
import {services} from '../../lib/services'
import Manager from './manager'
import Notices from './notices'

export const metadata={title:'監測管理',robots:{index:false,follow:false}}
export default async function Admin(){
  if(!valid((await cookies()).get(cookieName)?.value)) redirect('/')
  return <main className="admin">
    <a href="/">返回服務狀態</a>
    <h1>監測管理</h1>
    <form action="/admin/logout" method="post"><button>登出</button></form>
    <Notices rows={notices()}/>
    <h2>服務監測</h2>
    <Manager rows={services.map(({id,name,group})=>({id,name,group,enabled:enabled(id),notice:overridden(id)}))}/>
  </main>
}

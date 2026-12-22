import {cookies} from 'next/headers'
import {cookieName,valid,origin} from '../../lib/session'
import {pageLocale,type PageProps} from '../../lib/locale'
import {boardData} from '../../lib/board'
import Board from '../board'

export const dynamic='force-dynamic'

export default async function Page({params,searchParams}:PageProps & {searchParams:Promise<{range?:string}>}){
  const month=(await searchParams).range!=='24h'
  const locale=await pageLocale(params)
  const loggedIn=valid((await cookies()).get(cookieName)?.value)
  return <Board initial={{locale,month}} snapshot={{data:boardData(),loggedIn}} site={origin()}/>
}

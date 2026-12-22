import {boardData} from '../../../lib/board'
import {cookieName,valid} from '../../../lib/session'
import {cookies} from 'next/headers'

export async function GET(){
  const loggedIn=valid((await cookies()).get(cookieName)?.value)
  return Response.json({data:boardData(),loggedIn},{headers:{'Cache-Control':'private, no-store'}})
}

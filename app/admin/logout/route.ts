import {NextResponse, type NextRequest} from 'next/server'
import {origin,revoke,options,cookieName} from '../../../lib/session'
export function POST(req:NextRequest){
  const site=origin()
  if(!site || req.headers.get('origin')!==site) return new Response(null,{status:403})
  revoke(req.cookies.get(cookieName)?.value ?? '')
  const res=NextResponse.redirect(site+'/',303)
  res.cookies.set(cookieName,'',{...options,maxAge:0})
  return res
}

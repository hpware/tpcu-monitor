import {feeds,xml} from '../../../lib/feeds'
export async function GET(_:Request,{params}:{params:Promise<{format:string}>}){
  const {format}=await params
  if(format==='json') return Response.json(feeds().json)
  if(format!=='rss' && format!=='atom') return new Response(null,{status:404})
  return new Response(xml(feeds(),format==='atom'),{headers:{'Content-Type':'application/'+format+'+xml; charset=utf-8'}})
}

import {feeds} from '../../../../lib/feeds'
export async function GET(_:Request,{params}:{params:Promise<{file:string}>}){
  const {file}=await params
  const {summary}=feeds()
  const {page,status,incidents}=summary
  switch(file){
    case 'summary.json':return Response.json(summary)
    case 'current.json':return Response.json({page,status})
    case 'incidents.json':return Response.json({page,incidents})
    default:return Response.json({error:'Not Found'},{status:404})
  }
}

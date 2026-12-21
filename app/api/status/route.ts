import {services} from '../../../lib/services'
import {snapshot,enabled} from '../../../lib/store'

export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json(snapshot(services.filter(s=>enabled(s.id))), {headers:{'Cache-Control':'no-store'}})
}

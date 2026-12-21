import {arranged} from '../../../lib/placement'
import {snapshot,enabled} from '../../../lib/store'

export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json(snapshot(arranged().filter(s=>enabled(s.id))), {headers:{'Cache-Control':'no-store'}})
}

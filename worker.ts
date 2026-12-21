import {writeFileSync} from 'node:fs'
import { collect } from './lib/monitor.ts'
import { services } from './lib/services.ts'
import { enabled, overridden } from './lib/store.ts'

async function tick() {
  const start = Date.now()
  try {
    await collect(services.filter(s=>enabled(s.id) && !overridden(s.id)))
    if (process.env.WORKER_HEARTBEAT) writeFileSync(process.env.WORKER_HEARTBEAT, String(Date.now()))
  } catch (error) {
    console.error('Collection failed', error)
  }
  setTimeout(tick, Math.max(1000,60000-(Date.now()-start)))
}
void tick()

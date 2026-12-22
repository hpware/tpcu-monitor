import {writeFileSync} from 'node:fs'
import { collect } from './lib/monitor.ts'
import { catalog } from './lib/devices.ts'
import { due, nextWake } from './lib/interval.ts'
import { checkInterval, enabled, overridden } from './lib/store.ts'

const attempted = new Map<string,number>()

// Wake often enough to notice new settings and devices, but probe only what is due.
async function tick() {
  const start = Date.now()
  let wait = 10000
  try {
    const minutes = checkInterval()
    const active = catalog().filter(s=>enabled(s.id) && !overridden(s.id))
    const services = due(active,attempted,start,minutes)
    if (services.length) {
      const recorded = await collect(services)
      for (const s of services) {
        if (recorded) attempted.set(s.id,start)
        else attempted.delete(s.id)
      }
    }
    wait = nextWake(active,attempted,Date.now(),minutes)
    if (process.env.WORKER_HEARTBEAT) writeFileSync(process.env.WORKER_HEARTBEAT, String(Date.now()))
  } catch (error) {
    console.error('Collection failed', error)
  }
  setTimeout(tick, wait)
}
void tick()

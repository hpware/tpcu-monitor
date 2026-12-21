import type {Notice} from './notices.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import type { Override, Sample, Service, Row } from './types.ts'

let connection: DatabaseSync | undefined
export function db() {
  if (connection) return connection
  const dir = process.env.DATA_DIR || 'data'
  mkdirSync(dir,{recursive:true})
  const sql = new DatabaseSync(dir+'/monitor.sqlite')
  sql.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS samples (
      id TEXT, at INTEGER, up INTEGER, ms INTEGER, error TEXT, PRIMARY KEY(id,at)
    );
    CREATE TABLE IF NOT EXISTS overrides (id TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, expires INTEGER);
    CREATE TABLE IF NOT EXISTS disabled (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS recovered (event INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS resumed (id TEXT PRIMARY KEY, at INTEGER);
    CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, host TEXT, ip TEXT, time TEXT, action TEXT, reason TEXT, detail TEXT);
  `)
  if (!sql.prepare("PRAGMA table_info(samples)").all().some(c=>c.name==="error")) sql.exec("ALTER TABLE samples ADD COLUMN error TEXT")
  // Clearing an override keeps a NULL row so this seed never replaces an admin decision.
  sql.prepare('INSERT OR IGNORE INTO overrides VALUES (?,?)').run('newmoodle', JSON.stringify({
    since: Date.parse('2026-11-19T00:00:00+08:00'),
    reason:'因資安風險升高，教資中心已全面停止 Moodle 校內與校外服務，後續不再開放。',
    source:'https://aao.tpcu.edu.tw/p/406-1016-90579,r113.php?Lang=zh-tw'
  }))
  connection = sql
  return sql
}
export function setOverride(id:string, value:Override|null) {
  if (!value && overridden(id)) db().prepare("INSERT OR REPLACE INTO resumed VALUES (?,?)").run(id,Date.now())
  db().prepare('INSERT OR REPLACE INTO overrides VALUES (?,?)').run(id,value && JSON.stringify(value))
}
export function overridden(id:string): Override|null {
  const value = db().prepare('SELECT value FROM overrides WHERE id=?').get(id)?.value
  return typeof value === 'string' ? JSON.parse(value) : null
}
// Persist availability as 0 down, 1 healthy, 2 reachable with a certificate warning.
export function saveSample(id:string, sample:Sample) {
  if (overridden(id) || !enabled(id)) return
  const previous=db().prepare("SELECT up FROM samples WHERE id=? ORDER BY at DESC LIMIT 1").get(id)
  const resumed=db().prepare("SELECT at FROM resumed WHERE id=?").get(id)
  if (resumed && Number(resumed.at)>sample.at) return
  if (sample.up && !sample.degraded && (resumed || (previous && previous.up!==1))) {
    db().prepare("INSERT INTO recovered(id,at) VALUES (?,?)").run(id,sample.at)
    db().prepare("DELETE FROM recovered WHERE at<?").run(Date.now()-86400000)
  }
  if (resumed) db().prepare("DELETE FROM resumed WHERE id=?").run(id)
  db().prepare('INSERT OR REPLACE INTO samples VALUES (?,?,?,?,?)').run(id,sample.at,sample.degraded ? 2 : +sample.up,sample.ms,sample.error ?? null)
  db().prepare('DELETE FROM samples WHERE id=? AND at<?').run(id,Date.now()-86400000)
}
export function snapshot(services:Service[], latestOnly=false):Row[] {
  const since = Date.now()-86400000
  const query = db().prepare('SELECT at,up,ms,error FROM samples WHERE id=? AND at>=? ORDER BY at' + (latestOnly ? " DESC LIMIT 1" : ""))
  return services.map(service=>({
    ...service, override:overridden(service.id),
    history:query.all(service.id,since).map(s=>({at:Number(s.at),up:Boolean(s.up),...(s.up===2 ? {degraded:true} : {}),ms:Number(s.ms),...(s.error ? {error:String(s.error)} : {})}))
  }))
}
export function enabled(id:string){
  return !db().prepare('SELECT 1 FROM disabled WHERE id=?').get(id)
}
export function setEnabled(id:string,value:boolean){
  db().prepare(value?'DELETE FROM disabled WHERE id=?':'INSERT OR IGNORE INTO disabled VALUES (?)').run(id)
}
export function notices(){
  return db().prepare('SELECT * FROM notices ORDER BY time DESC,id DESC').all() as unknown as Notice[]
}
export function recoveries(){
  return db().prepare('SELECT * FROM recovered WHERE at>=? ORDER BY at DESC').all(Date.now()-86400000)
    .map(r=>({id:String(r.id),event:Number(r.event),at:Number(r.at)}))
}

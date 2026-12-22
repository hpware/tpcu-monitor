import {defaultInterval,isInterval} from './interval.ts'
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
    CREATE TABLE IF NOT EXISTS devices (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, url TEXT UNIQUE NOT NULL, category TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS daily (id TEXT, day INTEGER, healthy INTEGER, degraded INTEGER, down INTEGER, PRIMARY KEY(id,day));
    CREATE TRIGGER IF NOT EXISTS archive_sample BEFORE DELETE ON samples BEGIN
      INSERT INTO daily VALUES(OLD.id,(OLD.at+28800000)/86400000,OLD.up=1,OLD.up=2,OLD.up=0)
      ON CONFLICT(id,day) DO UPDATE SET healthy=healthy+excluded.healthy,degraded=degraded+excluded.degraded,down=down+excluded.down;
    END;
    CREATE TABLE IF NOT EXISTS placement (id INTEGER PRIMARY KEY, revision INTEGER, layout TEXT);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS disabled (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS resumed (id TEXT PRIMARY KEY, at INTEGER);
    CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, host TEXT, ip TEXT, time TEXT, action TEXT, reason TEXT, detail TEXT);
  `)
  if (!sql.prepare("PRAGMA table_info(samples)").all().some(c=>c.name==="error")) sql.exec("ALTER TABLE samples ADD COLUMN error TEXT")
  sql.exec('BEGIN IMMEDIATE')
  try {
    if(!sql.prepare('PRAGMA table_info(notices)').all().some(c=>c.name==='serviceId')){
      sql.exec("ALTER TABLE notices ADD COLUMN serviceId TEXT; UPDATE notices SET serviceId='ivideo' WHERE ip='120.102.7.123' AND id=(SELECT MAX(id) FROM notices WHERE ip='120.102.7.123')")
    }
    // The school blocked iVideo before notices had a type. Saved notices always carry one now, so this runs once.
    sql.exec("UPDATE overrides SET value=json_set(value,'$.kind','blocked') WHERE id='ivideo' AND value IS NOT NULL AND json_extract(value,'$.kind') IS NULL")
    sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS one_report_per_service ON notices(serviceId); COMMIT')
  } catch(error) {
    sql.exec('ROLLBACK')
    sql.close()
    throw error
  }
  // Clearing an override keeps a NULL row so this seed never replaces an admin decision.
  sql.prepare('INSERT OR IGNORE INTO overrides VALUES (?,?)').run('newmoodle', JSON.stringify({
    since: Date.parse('2026-11-19T00:00:00+08:00'),
    reason:'因資安風險升高，教資中心已全面停止 Moodle 校內與校外服務，後續不再開放。',
    source:'https://aao.tpcu.edu.tw/p/406-1016-90579,r113.php?Lang=zh-tw'
  }))
  sql.exec("CREATE INDEX IF NOT EXISTS daily_age ON daily(day)")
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
  const resumed=db().prepare("SELECT at FROM resumed WHERE id=?").get(id)
  if (resumed && Number(resumed.at)>sample.at) return
  if (resumed) db().prepare("DELETE FROM resumed WHERE id=?").run(id)
  db().prepare('INSERT OR REPLACE INTO samples VALUES (?,?,?,?,?)').run(id,sample.at,sample.degraded ? 2 : +sample.up,sample.ms,sample.error ?? null)
  db().prepare('DELETE FROM samples WHERE id=? AND at<?').run(id,Date.now()-86400000)
  db().prepare("DELETE FROM daily WHERE day < ?").run(Math.floor((Date.now()+28800000)/86400000)-29)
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
export function checkInterval(){
  const minutes=Number(db().prepare("SELECT value FROM settings WHERE key='interval'").get()?.value)
  return isInterval(minutes)?minutes:defaultInterval
}
export function setCheckInterval(minutes:number){
  db().prepare("INSERT OR REPLACE INTO settings VALUES ('interval',?)").run(String(minutes))
}
export function notices(){
  return db().prepare('SELECT * FROM notices ORDER BY time DESC,id DESC').all().map(n=>({...n})) as unknown as Notice[]
}

// Read both sides of the minute-to-day rollover in one consistent SQLite snapshot.
export function dailyCounts(id:string,now:number){
  return db().prepare(`
    SELECT day, SUM(healthy) AS healthy, SUM(degraded) AS degraded, SUM(down) AS down FROM (
      SELECT day,healthy,degraded,down FROM daily WHERE id=?
      UNION ALL
      SELECT (at+28800000)/86400000 AS day, up=1, up=2, up=0 FROM samples WHERE id=? AND at<=?
    ) GROUP BY day
  `).all(id,id,now).map(day=>({...day})) as {day:number;healthy:number;degraded:number;down:number}[]
}

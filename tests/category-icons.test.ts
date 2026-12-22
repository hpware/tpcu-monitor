import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {PUT} from '../app/api/admin/layout/route.ts'
import {placement} from '../lib/placement.ts'
import {cookieName,issue} from '../lib/session.ts'
import {boardData} from '../lib/board.ts'
import {defaultIcon,iconNames,isCategoryIcon} from '../lib/category-icons.ts'

const dir=mkdtempSync(tmpdir()+'/tpcu-icons-')
process.env.DATA_DIR=dir
after(()=>rmSync(dir,{recursive:true,force:true}))

test('existing layouts have category-specific defaults without an icon migration',()=>{
  assert.equal(defaultIcon('新校務系統'),'GraduationCap')
  assert.equal(defaultIcon('舊校務系統'),'Server')
  assert.equal(defaultIcon('圖書館'),'Library')
  assert.equal(new Set(iconNames).size,24)
  assert.ok(placement().sections.slice(0,-1).every(s=>isCategoryIcon(s.icon)))
})

test('icon selection validates, survives a rename and reload, and reaches the public board',async()=>{
  Object.assign(process.env,{SITE_URL:'https://monitor.example',OIDC_CLIENT_ID:'fixture',
    OIDC_ISSUER:'https://issuer.example/',OIDC_CLIENT_SECRET:'test-only'})
  const auth=issue(60)
  const save=(layout:ReturnType<typeof placement>)=>PUT(new Request('https://monitor.example/api/admin/layout',{
    method:'PUT',headers:{cookie:cookieName+'='+auth,origin:'https://monitor.example'},body:JSON.stringify(layout)
  }))
  const draft=placement()
  draft.sections[0].icon='constructor'
  assert.equal((await save(draft)).status,400)
  draft.sections[0].icon='Wifi'
  assert.equal((await save(draft)).status,204)
  const renamed=placement()
  renamed.sections[0].name='新分類'
  assert.equal((await save(renamed)).status,204)
  assert.equal(boardData().rows.find(r=>r.group==='新分類')?.icon,'Wifi')
  execFileSync(process.execPath,['--input-type=module','-e',"import {placement} from './lib/placement.ts'; if(placement().sections[0].icon!=='Wifi') process.exit(1)"])
})

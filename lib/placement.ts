import {defaultIcon,isCategoryIcon} from './category-icons.ts'
import {catalog} from './devices.ts'
import {services} from './services.ts'
import {db} from './store.ts'

export type Section={name:string; ids:string[]; icon?:string}
export const hidden='舊校務節點'
const index=()=>new Map(catalog().map(s=>[s.id,s]))
const names=[...new Set(services.map(s=>s.group))].filter(g=>g!==hidden).concat(hidden)

export function validLayout(input:unknown):input is Section[]{
  const byId=index()
  if(!Array.isArray(input)||input.length>names.length+byId.size) return false
  const remaining=new Set(byId.keys())
  const seen=new Set<string>()
  for(const section of input){
    const {name,ids}=section??{}
    if(section?.icon!==undefined && !isCategoryIcon(section.icon)) return false
    if(typeof name!=='string'||!name.trim()||name.trim()!==name||name==="不顯示"||name.length>40||
      seen.has(name)||!Array.isArray(ids)||ids.length>byId.size) return false
    seen.add(name)
    for(const id of ids) if(!remaining.delete(id)) return false
  }
  return !remaining.size && input.at(-1)?.name===hidden
}

export function placement(){
  const byId=index()
  const saved=db().prepare('SELECT revision, layout FROM placement WHERE id=1').get()
  const sections:Section[]=saved?JSON.parse(String(saved.layout)):[]
  // Retain manual order across catalog additions and removals.
  const remaining=new Set(byId.keys())
  for(const section of sections) section.ids=section.ids.filter(id=>remaining.delete(id))
  for(const name of saved?[hidden]:names){
    if(!sections.some(s=>s.name===name)) sections.push({name,ids:[]})
  }
  for(const id of remaining){
    const target=sections.find(s=>s.name===byId.get(id)!.group) ?? sections.find(s=>s.name===hidden)!
    target.ids.push(id)
  }
  for(const section of sections){
    if(section.name!==hidden && !isCategoryIcon(section.icon)) section.icon=defaultIcon(section.name)
  }
  sections.sort((a,b)=>Number(a.name===hidden)-Number(b.name===hidden))
  return {revision:Number(saved?.revision??0),sections}
}

export function arranged(sections=placement().sections){
  const byId=index()
  return sections.flatMap(({name,ids})=>ids.map(id=>({...byId.get(id)!,group:name})))
}

import {lookup} from 'node:dns/promises'
import {isIP} from 'node:net'
import ipaddr from 'ipaddr.js'
import {services} from './services.ts'
import {db} from './store.ts'
import type {Service} from './types.ts'

export function catalog():Service[]{
  const devices=db().prepare("SELECT 'device-'||id AS id,name,url,category AS 'group' FROM devices ORDER BY id").all()
  return services.concat(devices as unknown as Service[])
}

export function publicAddress(address:string){
  const ip=ipaddr.parse(address)
  return ip.range()==='unicast' && (ip.kind()==='ipv4'||(ip.toByteArray()[0]&224)===32)
}

export function deviceUrl(value:string){
  const url=URL.parse(value)
  if(!url || !['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>2048) return null
  const host=url.hostname.replace(/^\[|\]$/g,'')
  if(isIP(host)?!publicAddress(host):!host.includes('.')||/(^|\.)(localhost|local|internal)\.?$/i.test(host)) return null
  url.hash=''
  return url
}

// Resolve and pin the destination on each hop, including certificate retries.
export async function destination(url:URL){
  if(!deviceUrl(url.href)) throw new Error('Invalid device address')
  const host=url.hostname.replace(/^\[|\]$/g,'')
  const records=await lookup(host,{all:true})
  if(!records.length||records.some(r=>!publicAddress(r.address))) throw new Error('Non-public destination')
  return records.find(r=>r.family===4)??records[0]
}

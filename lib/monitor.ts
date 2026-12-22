import {get as httpGet} from 'node:http'
import {destination} from './devices.ts'
import { Resolver } from 'node:dns/promises'
import { get } from 'node:https'
import { saveSample } from './store.ts'
import type { Sample, Service } from './types.ts'

function errorCode(err:unknown):string {
  if (!(err instanceof Error)) return ''
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'TIMEOUT'
  return 'code' in err ? String(err.code) : errorCode(err.cause)
}

const certificateErrors = new Set([
  'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'ERR_TLS_CERT_ALTNAME_INVALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN', 'CERT_UNTRUSTED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_GET_ISSUER_CERT', 'INVALID_CA', 'CERT_REVOKED',
])

type Result = {status:number; location?:string | null}

// Isolate this diagnostic request from all other TLS connections and credentials.
function retryCertificate(url:URL, signal:AbortSignal):Promise<Result> {
  return new Promise((resolve,reject) => {
    get(url, {agent:false, rejectUnauthorized:false, signal}, response => {
      resolve({status:response.statusCode ?? 0, location:response.headers.location})
      response.destroy()
    }).on('error',reject)
  })
}

async function deviceRequest(url:URL,signal:AbortSignal,verify=true):Promise<Result>{
  const {address,family}=await destination(url)
  const request=url.protocol==='https:'?get:httpGet
  return new Promise((resolve,reject)=>{
    request(url,{agent:false,signal,family,rejectUnauthorized:verify,
      lookup:(_host,_options,done)=>done(null,address,family)
    },response=>{
      resolve({status:response.statusCode??0,location:response.headers.location})
      response.destroy()
    }).on('error',reject)
  })
}

async function check(url:URL, signal:AbortSignal,device:boolean):Promise<Omit<Sample,'at'|'ms'>> {
  const origin = url.origin
  let warning:string | undefined
  for (let hop=0; hop<=10; hop++) {
    let result:Result
    try {
      if(device) result=await deviceRequest(url,signal)
      else {
        const response = await fetch(url, {redirect:'manual', signal})
        result = {status:response.status, location:response.headers.get('location')}
        await response.body?.cancel().catch(()=>undefined)
      }
    } catch (err) {
      const code = errorCode(err)
      if (url.protocol !== 'https:' || url.origin !== origin || !certificateErrors.has(code)) throw err
      warning = code === 'CERT_HAS_EXPIRED' ? 'TLS 憑證已過期' : 'TLS 憑證驗證失敗'
      try { result = device?await deviceRequest(url,signal,false):await retryCertificate(url,signal) } catch (retryError) {
        return {up:false,error:warning+' · '+(errorCode(retryError).includes('TIMEOUT') ? '連線逾時' : '連線失敗')}
      }
    }
    if ([301,302,303,307,308].includes(result.status) && result.location) {
      url = new URL(result.location,url)
      if (url.username || url.password || (warning && url.origin !== origin)) {
        return {up:false,error:'無法驗證重新導向'}
      }
      continue
    }
    if (result.status < 200 || result.status >= 300) return {up:false,error:[warning, 'HTTP '+result.status].filter(Boolean).join(' · ')}
    return warning ? {up:true,degraded:true,error:warning} : {up:true}
  }
  return {up:false,error:'重新導向次數過多'}
}

export async function probe(service:Service):Promise<Sample> {
  const at = Date.now()
  const start = performance.now()
  let result:Omit<Sample,'at'|'ms'>
  try {
    if (service.id === 'mx') {
      const resolver = new Resolver({timeout:3000, tries:2})
      const records = await resolver.resolveMx('tpcu.edu.tw')
      result = {up:records.some(r=>Boolean(r.exchange))}
    } else {
      result = await check(new URL(service.url),AbortSignal.timeout(10000),service.id.startsWith('device-'))
    }
  } catch (err) {
    const code = errorCode(err)
    result = {up:false,error:code.includes('TIMEOUT') ? '連線逾時'
      : code === 'ENOTFOUND' ? 'DNS 解析失敗' : certificateErrors.has(code) ? 'TLS 憑證驗證失敗' : '連線失敗'}
  }
  return {at,...result,ms:Math.round(performance.now()-start)}
}

async function online():Promise<boolean> {
  try {
    // Any verified HTTPS response proves connectivity, whatever its status.
    await fetch('https://www.gstatic.com/generate_204',{method:'HEAD',signal:AbortSignal.timeout(5000)})
    return true
  } catch { return false }
}

// Returns false when the round was discarded and should be retried.
export async function collect(services: Service[], reachable = online): Promise<boolean> {
  const samples = await Promise.all(services.map(probe))
  // When everything fails at once, rule out the monitor's own connection before blaming the services.
  if (samples.length && samples.every(s=>!s.up) && !await reachable()) {
    console.error('Monitor is offline, discarding this round')
    return false
  }
  samples.forEach((sample,i)=>saveSample(services[i].id,sample))
  return true
}

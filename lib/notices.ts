export type Notice={id:number;serviceId:string|null;host:string;ip:string;time:string;action:string;reason:string;detail:string}
export function parseRow(text:string){
  const [host='',ip='',date='',action='',reason='',...details]=text.trim().split('\t').map(v=>v.trim())
  return {host:ip==='120.102.7.123'?'iVideo':host,ip,time:date.replace(' ','T'),action,reason,detail:details.filter(Boolean).join(' ')}
}

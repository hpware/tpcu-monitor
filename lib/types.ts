export type Service = {id:string; name:string; group:string; url:string}
export type Override = {kind?:'blocked'|'offline';reason:string; source:string; since:number}
export type Sample = {at:number; up:boolean; degraded?:boolean; ms:number; error?:string}
export type Row = Service & {history:Sample[]; override:Override|null}

// Pure transfer codec; used by tests as well as the Firebase adapter.
// No learning storage writes, auth tokens, or network operations in this module.
export const CHUNK_CHARS = 400000;
export const MAX_CHUNKS = 16;
export const MAX_RAW = CHUNK_CHARS * MAX_CHUNKS * 3 / 4;
export const MAX_NOTE = 12000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HASH = /^[0-9a-f]{64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function validDay(s) {
  if (typeof s !== 'string' || !DAY.test(s)) return false;
  const d = new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || typeof obj.version !== 'string' || !obj.version || !('pomodoro' in obj) || !('lectures' in obj)) throw Error('HUMAN-OS 백업 형식이 아닙니다.');
  return obj;
}
export function backupCounts(obj) {
  validateBackup(obj);
  const count = key => {
    let v=obj[key]; if(typeof v==='string') {try{v=JSON.parse(v);}catch{return 0;}}
    return v && typeof v==='object'?Object.keys(v).length:0;
  };
  return {studySessions:count('studySessions'),pomodoro:count('pomodoro'),lectures:count('lectures'),dailyLogs:count('dailyLogs')};
}
export async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function toBase64(bytes) {
  let s=''; for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
}
export function fromBase64(text) {
  if(typeof text!=='string'||!text.length||text.length>CHUNK_CHARS*MAX_CHUNKS||text.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(text))throw Error('전송 데이터 형식 오류');
  let binary;try{binary=atob(text);}catch{throw Error('전송 데이터 형식 오류');}
  const bytes=Uint8Array.from(binary,x=>x.charCodeAt(0));
  if(toBase64(bytes)!==text)throw Error('전송 데이터 형식 오류');
  return bytes;
}
export function chunkId(i) {if(!Number.isInteger(i)||i<0||i>=MAX_CHUNKS)throw Error('조각 번호 오류');return 'c'+String(i).padStart(2,'0');}
export async function encodeSnapshot(obj, generation=crypto.randomUUID()) {
  validateBackup(obj);if(!UUID.test(generation))throw Error('전송 ID 오류');
  // Exact same formatting as the existing handleExport() backup button.
  const bytes=new TextEncoder().encode(JSON.stringify(obj,null,2));
  if(bytes.length>MAX_RAW)throw Error('전송 한도(4.8 MB)를 초과했습니다. 기존 JSON 백업을 사용하세요.');
  const b64=toBase64(bytes),parts=[];
  for(let i=0;i<b64.length;i+=CHUNK_CHARS)parts.push({generation,index:parts.length,data:b64.slice(i,i+CHUNK_CHARS)});
  return {meta:{version:1,generation,sha256:await sha256(bytes),rawBytes:bytes.length,chunks:parts.length},parts};
}
export function validateMeta(meta) {
  if(!meta||meta.version!==1||typeof meta.generation!=='string'||!UUID.test(meta.generation)||typeof meta.sha256!=='string'||!HASH.test(meta.sha256)||!Number.isInteger(meta.rawBytes)||meta.rawBytes<1||meta.rawBytes>MAX_RAW||!Number.isInteger(meta.chunks)||meta.chunks<1||meta.chunks>MAX_CHUNKS||meta.chunks!==Math.ceil((Math.ceil(meta.rawBytes/3)*4)/CHUNK_CHARS))throw Error('전송 메타데이터 오류');
  return meta;
}
export async function decodeSnapshot(meta,parts) {
  validateMeta(meta);
  if(!Array.isArray(parts)||parts.length!==meta.chunks)throw Error('전송 조각 누락');
  for(let i=0;i<parts.length;i++) {
    const p=parts[i];if(!p||p.generation!==meta.generation||p.index!==i||typeof p.data!=='string'||!p.data.length||p.data.length>CHUNK_CHARS||(i<parts.length-1&&p.data.length!==CHUNK_CHARS))throw Error('전송 중 기록이 변경됐습니다. 다시 불러오세요.');
  }
  const b64=parts.map(p=>p.data).join(''),bytes=fromBase64(b64);
  if(bytes.length!==meta.rawBytes||await sha256(bytes)!==meta.sha256)throw Error('전송 무결성 검증 실패');
  validateBackup(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  return {b64,bytes};
}
export function validateNote(payload) {
  if(!payload||!['analysis','release'].includes(payload.kind)||typeof payload.text!=='string'||!payload.text.trim()||payload.text.length>MAX_NOTE||payload.text.includes('\u0000'))throw Error('공유할 내용을 12,000자 이내로 확인하세요.');
  if(payload.kind==='analysis'){
    if(!validDay(payload.start)||!validDay(payload.end)||payload.start>payload.end)throw Error('분석 기간 오류');
    return {kind:'analysis',start:payload.start,end:payload.end,text:payload.text.trim()};
  }
  if(typeof payload.releaseVersion!=='string'||!payload.releaseVersion.trim()||payload.releaseVersion.length>80||/[\r\n\u0000]/.test(payload.releaseVersion))throw Error('완료된 개발 버전을 확인하세요.');
  return {kind:'release',releaseVersion:payload.releaseVersion.trim(),text:payload.text.trim()};
}
export function parseBridgeConfig(href) {
  const url=new URL(href);if(url.searchParams.get('pc-relay')!=='1')return null;
  if(url.origin!=='https://jgwdwon.github.io'||url.pathname!=='/human-os/')throw Error('공식 HUMAN-OS 웹 주소에서만 PC 연결을 사용할 수 있습니다.');
  const h=new URLSearchParams(url.hash.slice(1));
  if(h.size!==3||!['port','nonce','op'].every(k=>h.getAll(k).length===1))throw Error('PC 연결 주소 오류');
  const p=h.get('port'),nonce=h.get('nonce'),op=h.get('op');
  if(!/^\d{4,5}$/.test(p)||Number(p)<1024||Number(p)>65535||! /^[A-Za-z0-9_-]{43}$/.test(nonce)||!['pull','analysis','release'].includes(op))throw Error('PC 연결 주소 오류');
  return {origin:'http://127.0.0.1:'+Number(p),nonce,op};
}

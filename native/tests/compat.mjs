import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {webcrypto} from 'node:crypto'
if(!globalThis.crypto)globalThis.crypto=webcrypto
const load=name=>import(resolve(process.argv[2]||'..','src/utils',name))
const {validFinanceBackup}=await load('financeReview.mjs')
const {validRecoveryBackup}=await load('recoveryBackup.mjs')
const {encodeSnapshot,decodeSnapshot}=await load('relayCodec.mjs')
for(const f of ['synthetic','parity','port']){
 const record=JSON.parse(readFileSync('build/'+f+'.json'))
 assert(validFinanceBackup(record.financeReviews))
 if(f==='parity')assert(validRecoveryBackup(record.recoverySupport))
 const {meta,parts}=await encodeSnapshot(record)
 const test=await decodeSnapshot(meta,parts)
 assert.deepEqual(JSON.parse(new TextDecoder().decode(test.bytes)),record)
 if(f==='port') (await import('node:fs')).writeFileSync('build/wire.json',JSON.stringify({meta,b64:parts.map(p=>p.data).join('')}));console.log('Legacy backup & PC codec OK',f)
}

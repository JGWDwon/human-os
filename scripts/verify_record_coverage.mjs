import assert from 'node:assert/strict';
import { recordedMinutes, readPomodoroRecords, summarizeSources } from '../src/utils/recordCoverage.js';
const today = '2026-12-09';
const data = {'2026-12-06': {totalMinutes:0}, '2026-12-07':{totalMinutes:120}, '2026-12-08':{totalMinutes:null}, '2026-12-10':{totalMinutes:100}};
const cases = [
 ['explicit zero', () => assert.deepEqual(recordedMinutes(data,'2026-12-06',today),{minutes:0,label:null,recorded:true})],
 ['positive record', () => assert.deepEqual(recordedMinutes(data,'2026-12-07',today),{minutes:120,label:null,recorded:true})],
 ['missing day', () => assert.equal(recordedMinutes(data,'2026-12-05',today).label,'미기록')],
 ['null minutes', () => assert.equal(recordedMinutes(data,'2026-12-08',today).label,'미기록')],
 ['future day', () => assert.deepEqual(recordedMinutes(data,'2026-12-10',today),{minutes:0,label:'미도래',recorded:false})],
 ['invalid numeric', () => {for (const totalMinutes of [-1,NaN,Infinity,'20',undefined]) assert.equal(recordedMinutes({[today]:{totalMinutes}},today,today).recorded,false)}],
 ['missing and malformed storage', () => {for (const value of [null,'null','[1]','bad','42']) assert.deepEqual(readPomodoroRecords({getItem:()=>value}),{})}],
 ['invalid value label', () => assert.equal(recordedMinutes({[today]:{totalMinutes:'20'}},today,today).label,'값 확인')],
 ['source separation', () => { const r = summarizeSources({'2026-12-06':{totalMinutes:60,timestamps:[{minutes:20},{minutes:0},'legacy']}}, ['2026-12-06','2026-12-10'],today,()=>[{type:'focus',durationMins:40},{type:'pause',durationMins:5},{type:'focus',durationMins:'bad'}],()=>true); assert.equal(r.timerMinutes,60); assert.equal(r.explicitDetailMinutes,20); assert.equal(r.fallbackCount,2); assert.equal(r.focusMinutes,40); assert.equal(r.invalidFocusCount,1); assert.equal(r.vacationDays,1); assert.equal(r.elapsedDays,1); }],
 ['read-only', () => assert.deepEqual(readPomodoroRecords({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('write')}),data)],
 ['recorded-day average', () => {const rows=['2026-12-05','2026-12-06','2026-12-07','2026-12-10'].map(d=>recordedMinutes(data,d,today));assert.equal(rows.reduce((s,r)=>s+r.minutes,0)/rows.filter(r=>r.recorded).length,60)}],
];
for(const [name,run] of cases){run();console.log('PASS',name)}
console.log(`${cases.length} passed`);

import test from 'node:test';import assert from 'node:assert/strict';import {storage,calculateLecture14Score,calculateSleepDuration} from '../src/utils/storage.js';import {inferBedDateType,sleepInterval,plannerClip,plannerSleep} from '../src/utils/time-model.mjs';
const m=new Map();globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};globalThis.window={dispatchEvent(){}};globalThis.CustomEvent=class{};
test('22:00 to 05:00 previous date',()=>{m.clear();storage.saveDailyLog('2026-12-13',{bedTime:'22:00'});const l=storage.saveDailyLog('2026-12-13',{wakeTime:'05:00'});assert.equal(l.bedDate,'2026-12-12');assert.equal(l.wakeDate,'2026-12-13');assert.equal(calculateSleepDuration(l.bedTime,l.wakeTime,l.bedDateType).totalMinutes,420)});
test('editing changes date',()=>{const l=storage.saveDailyLog('2026-12-13',{bedTime:'02:00',wakeTime:'08:00'});assert.equal(l.bedDate,'2026-12-13');assert.equal(l.bedDateType,'same')});
test('daytime sleep',()=>{const l=storage.saveDailyLog('2026-12-13',{bedTime:'13:00',wakeTime:'16:00'});assert.equal(l.bedDateType,'same')});
test('year boundary and clear',()=>{const l=storage.saveDailyLog('2027-01-01',{bedTime:'23:30',wakeTime:'07:00'});assert.equal(l.bedDate,'2026-12-31');assert.equal(storage.saveDailyLog('2027-01-01',{wakeTime:''}).bedDate,undefined)});
test('invalid and equal times',()=>{assert.equal(inferBedDateType('05:00','05:00'),null);assert.equal(inferBedDateType('25:00','05:00'),null);assert.equal(calculateSleepDuration('05:00','05:00'),null)});
test('sleep backup restoration',()=>{m.clear();storage.saveDailyLog('2026-12-13',{bedTime:'22:00',wakeTime:'05:00'});storage.saveDailyLog('2026-12-13',{diary:'test'});const b=storage.getAllData();m.clear();assert.equal(storage.importData(b),true);assert.equal(storage.getDailyLogByDate('2026-12-13').bedDate,'2026-12-12')});
test('legacy score hidden on nested review and export',()=>{m.clear();const raw=JSON.stringify([{id:'old',score14:63,reviews:[{id:'r',score14:63,dayOffset:7}]}]);m.set('human_os_lectures_v1',raw);const l=storage.getLectures()[0];assert.equal(l.score14,undefined);assert.equal(l.reviews[0].score14,undefined);assert.equal(calculateLecture14Score(l),null);assert.equal(JSON.parse(storage.getAllData().lectures)[0].reviews[0].score14,undefined);assert.equal(m.get('human_os_lectures_v1'),raw)});
test('same date activation only new track',()=>{m.clear();const old=storage.addLecture('세회','기본','2026-12-13');storage.enableScoring();storage.addSubject('세회 객관식');const fresh=storage.addLecture('세회 객관식','객관식','2026-12-13');assert.equal(old.scoringEnabled,false);assert.equal(fresh.scoringEnabled,true);assert.ok(fresh.registeredAt);assert.equal(storage.getLectures()[0].scoringEnabled,false)});
test('05:00 boundary',()=>{const e=sleepInterval('2026-12-13','22:00','05:00',inferBedDateType('22:00','05:00'));assert.equal(plannerClip('2026-12-12',e).end-plannerClip('2026-12-12',e).start,420);assert.equal(plannerClip('2026-12-13',e),null)});

test('guide and study room append to the same daily diary and preserve timestamps, legacy notes and backup restoration',()=>{
  m.clear();
  const date='2026-12-19';
  storage.saveDailyLog(date,{diary:'기존 회고',bedTime:'23:00',wakeTime:'07:00'});
  storage.addQuickDiaryEntry(date,'공부방에서 기록',new Date(2026,11,19,9,10));
  const saved=storage.addQuickDiaryEntry(undefined,'  가이드에서 기록  ',new Date(2026,11,19,10,20));
  assert.equal(saved.entry.time,'10:20');
  assert.equal(saved.entry.text,'가이드에서 기록');
  assert.equal(saved.log.reflection,'기존 회고');
  assert.equal(saved.log.bedTime,'23:00');
  assert.deepEqual(saved.log.quickEntries.map(entry=>entry.text),['공부방에서 기록','가이드에서 기록']);
  assert.equal(saved.log.diary,'기존 회고\n[09:10] 공부방에서 기록\n[10:20] 가이드에서 기록');
  assert.equal(storage.addQuickDiaryEntry(undefined,'   ',new Date(2026,11,19,10,21)),null);
  storage.addQuickDiaryEntry('2026-12-18','이전 날짜 기록',new Date(2026,11,19,10,25));
  const backup=storage.getAllData();
  m.clear();
  assert.equal(storage.importData(backup),true);
  assert.deepEqual(storage.getDailyLogByDate(date).quickEntries,saved.log.quickEntries);
  assert.equal(storage.getDailyLogByDate('2026-12-18').quickEntries.length,1);
});

test('sleep timetable shows the entire sleep on its wake date while coloring the actual time window',()=>{
  m.clear();
  const friday=storage.saveDailyLog('2026-12-18',{bedTime:'01:00',wakeTime:'08:45',bedDateType:'same'});
  const saturday=storage.saveDailyLog('2026-12-19',{bedTime:'21:00',wakeTime:'05:00',bedDateType:'prev'});
  const logs=[['2026-12-18',friday],['2026-12-19',saturday]];
  assert.deepEqual(plannerSleep('2026-12-18',logs),{totalMinutes:465,clips:[
    {start:0,end:225,type:'sleep'},{start:960,end:1440,type:'sleep'}
  ]});
  assert.deepEqual(plannerSleep('2026-12-19',logs),{totalMinutes:480,clips:[]});
  assert.deepEqual(plannerSleep('2026-12-17',logs),{totalMinutes:0,clips:[{start:1200,end:1440,type:'sleep'}]});
  assert.equal(plannerSleep('2026-12-18',logs).totalMinutes+plannerSleep('2026-12-19',logs).totalMinutes,945);
});

test('sleep after midnight, daytime sleep and incomplete records preserve grid boundaries and daily totals',()=>{
  const logs=[
    ['2026-12-20',{bedTime:'02:00',wakeTime:'08:00'}],
    ['2026-12-21',{bedTime:'13:00',wakeTime:'16:00',bedDateType:'same'}],
    ['2026-12-22',{bedTime:'22:00',wakeTime:''}]
  ];
  assert.deepEqual(plannerSleep('2026-12-19',logs),{totalMinutes:0,clips:[{start:1260,end:1440,type:'sleep'}]});
  assert.deepEqual(plannerSleep('2026-12-20',logs),{totalMinutes:360,clips:[{start:0,end:180,type:'sleep'}]});
  assert.deepEqual(plannerSleep('2026-12-21',logs),{totalMinutes:180,clips:[{start:480,end:660,type:'sleep'}]});
  assert.deepEqual(plannerSleep('2026-12-22',logs),{totalMinutes:0,clips:[]});
});

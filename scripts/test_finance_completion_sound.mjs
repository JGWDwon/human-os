import {test,mock} from 'node:test';
import assert from 'node:assert/strict';

let native=true;
let permission='granted';
let fail=false;
const calls=[];
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
mock.module('@capacitor/core',{namedExports:{Capacitor:{isNativePlatform:()=>native}}});
mock.module('@capacitor/local-notifications',{namedExports:{LocalNotifications:{
  checkPermissions:async()=>({display:permission}),
  createChannel:async channel=>calls.push(['channel',channel]),
  cancel:async options=>calls.push(['cancel',options]),
  schedule:async options=>{calls.push(['schedule',options]);if(fail)throw Error('synthetic failure');},
}}});
const {notifyFinanceCompletion,scheduleFocusNotification,notifyScheduledFocusCompletion,cancelFocusNotifications,retireRestTimer}=await import('../src/utils/pomodoroNotifications.js');
const bell=async()=>calls.push(['bell']);

test('native finance finish waits for focus alarm cancellation and uses the existing bell exactly once',async()=>{
  calls.length=0;
  await notifyFinanceCompletion(Promise.resolve().then(()=>calls.push(['focus cancelled'])),bell);
  assert.deepEqual(calls.map(c=>c[0]),['focus cancelled','channel','cancel','schedule']);
  assert.equal(calls[1][1].id,'pomodoro-alarm-v5');
  assert.equal(calls[1][1].importance,4);
  assert.equal(calls[1][1].sound,'bell2');
  assert.equal(calls[2][1].notifications[0].id,1015);
  assert.equal(calls[3][1].notifications[0].sound,'bell2');
  calls.length=0;
  await notifyFinanceCompletion(undefined,bell,'원가');
  assert.equal(calls[2][1].notifications[0].title,'원가 복습 완료');
});

test('denied native permission and a web browser play the same local bell once',async()=>{
  calls.length=0;permission='denied';
  await notifyFinanceCompletion(undefined,bell);
  assert.deepEqual(calls,[['bell']]);
  native=false;calls.length=0;
  await notifyFinanceCompletion(undefined,bell);
  assert.deepEqual(calls,[['bell']]);
});

test('a failed native notification uses the local bell fallback once',async()=>{
  native=true;permission='granted';fail=true;calls.length=0;
  await notifyFinanceCompletion(undefined,bell);
  assert.deepEqual(calls.map(c=>c[0]),['channel','cancel','schedule','bell']);
});

test('normal native focus schedules one high-importance chime and completion or catch-up never plays again',async()=>{
  native=true; permission='granted'; fail=false; calls.length=0; mem.clear();
  const endTime=Date.now()+60000;
  const args={endTime,title:'집중 완료',body:'30분',isCurrent:()=>true};
  assert.ok(await scheduleFocusNotification(args));
  const scheduled=calls.find(c=>c[0]==='schedule')[1].notifications[0];
  const channel=calls.find(c=>c[0]==='channel')[1];
  assert.equal(scheduled.id,1001);
  assert.equal(scheduled.channelId,channel.id);
  assert.equal(scheduled.sound,'bell2');
  assert.equal(channel.importance,4);
  assert.equal(channel.sound,'bell2');
  assert.equal(scheduled.schedule.at.getTime(),endTime);
  await notifyScheduledFocusCompletion(args,bell);
  await notifyScheduledFocusCompletion({...args,catchUp:true},bell);
  assert.deepEqual(calls.map(c=>c[0]),['cancel','channel','schedule']);
});

test('a failed focus schedule falls back once and cancellation cannot leave a stale queued alarm',async()=>{
  native=true; permission='denied'; fail=false; calls.length=0; mem.clear();
  const args={endTime:Date.now()+60000,title:'집중 완료',body:'30분',isCurrent:()=>true};
  assert.equal(await scheduleFocusNotification(args),false);
  await notifyScheduledFocusCompletion(args,bell);
  await notifyScheduledFocusCompletion(args,bell);
  assert.deepEqual(calls.map(c=>c[0]),['cancel','bell']);
  permission='granted'; calls.length=0;
  const stale=scheduleFocusNotification({...args,endTime:args.endTime+1,isCurrent:()=>false});
  await cancelFocusNotifications();
  assert.equal(await stale,false);
  assert.deepEqual(calls.map(c=>c[0]),['cancel']);
});

test('web completion plays one chime and issues one silent popup for the same timestamp',async()=>{
  native=false; calls.length=0; mem.clear();
  globalThis.Notification=class {
    static permission='granted';
    constructor(title,options){ calls.push(['popup',title,options]); }
  };
  const args={endTime:1234,title:'집중 완료',body:'10분'};
  await notifyScheduledFocusCompletion(args,bell);
  await notifyScheduledFocusCompletion(args,bell);
  assert.deepEqual(calls.map(c=>c[0]),['bell','popup']);
  assert.equal(calls[1][2].silent,true);
});

test('retiring the standalone rest timer cancels its old alarms without changing learning records',async()=>{
  native=true; calls.length=0; mem.clear();
  mem.set('human_os_timer_mode_v1','rest');
  mem.set('human_os_rest_timer_v1','{"isRunning":true}');
  mem.set('human_os_rest_preset','15');
  mem.set('human_os_study_sessions_v1','{"2026-12-19":[{"type":"rest","durationMins":10}]}');
  await retireRestTimer();
  assert.equal(mem.get('human_os_timer_mode_v1'),'review');
  assert.ok(!mem.has('human_os_rest_timer_v1') && !mem.has('human_os_rest_preset'));
  assert.equal(mem.get('human_os_study_sessions_v1'),'{"2026-12-19":[{"type":"rest","durationMins":10}]}');
  assert.deepEqual(calls,[['cancel',{notifications:[{id:1013},{id:1014}]}]]);
});

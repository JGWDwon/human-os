import {test,mock} from 'node:test';
import assert from 'node:assert/strict';

let native=true;
let permission='granted';
let fail=false;
const calls=[];
mock.module('@capacitor/core',{namedExports:{Capacitor:{isNativePlatform:()=>native}}});
mock.module('@capacitor/local-notifications',{namedExports:{LocalNotifications:{
  checkPermissions:async()=>({display:permission}),
  createChannel:async channel=>calls.push(['channel',channel]),
  cancel:async options=>calls.push(['cancel',options]),
  schedule:async options=>{calls.push(['schedule',options]);if(fail)throw Error('synthetic failure');},
}}});
const {notifyFinanceCompletion}=await import('../src/utils/pomodoroNotifications.js');
const bell=async()=>calls.push(['bell']);

test('native finance finish waits for focus alarm cancellation and uses the existing bell exactly once',async()=>{
  calls.length=0;
  await notifyFinanceCompletion(Promise.resolve().then(()=>calls.push(['focus cancelled'])),bell);
  assert.deepEqual(calls.map(c=>c[0]),['focus cancelled','channel','cancel','schedule']);
  assert.equal(calls[1][1].id,'pomodoro-alarm-v4');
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

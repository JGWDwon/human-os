import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let native = true;
let permission = 'granted';
let pending = [];
let listener;
const calls = [];
mock.module('@capacitor/core',{namedExports:{Capacitor:{isNativePlatform:()=>native}}});
mock.module('@capacitor/local-notifications',{namedExports:{LocalNotifications:{
  checkPermissions: async()=>({display:permission}),
  getPending: async()=>({notifications:pending}),
  createChannel: async channel=>calls.push(['channel',channel]),
  schedule: async ({notifications})=>{
    calls.push(['schedule',notifications]);
    pending=[...pending.filter(item=>!notifications.some(next=>next.id===item.id)),...notifications];
  },
  cancel: async({notifications})=>{
    calls.push(['cancel',notifications]);
    pending=pending.filter(item=>!notifications.some(next=>next.id===item.id));
  },
  addListener: async(event,callback)=>{ assert.equal(event,'localNotificationActionPerformed'); listener=callback; return {remove:async()=>{listener=null;}}; },
}}});
mock.module('../src/utils/notificationAudio.js',{namedExports:{NATIVE_CHIME:'bell2',playNotificationAudio:async()=>calls.push(['bell'])}});
mock.module('../src/utils/pomodoroNotifications.js',{namedExports:{focusAlertIsRecent:()=>false,showWebNotification:async(...args)=>calls.push(['web',...args])}});

const { makeThoughtPlan, dueThoughtSlot, syncNativeThoughtReminders, saveThoughtRemindersEnabled,
  thoughtRemindersEnabled, listenForThoughtNotification, consumeThoughtRoute, syncWebThoughtReminders } = await import('../src/utils/thoughtReminder.js');

function memoryStore() {
  const values = new Map();
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
}

const today = new Date(2026,11,19,10,0,0);

test('each weekday has independent morning and afternoon times; refresh retains today and only renews an elapsed weekday',()=>{
  let count=0;
  const plan=makeThoughtPlan(today,[],()=>++count/20);
  assert.equal(plan.length,14);
  assert.equal(new Set(plan.map(slot=>slot.id)).size,14);
  for (let day=1;day<=7;day++) {
    const [morning,afternoon]=plan.filter(slot=>slot.weekday===day);
    assert.ok(morning.minute>=540 && morning.minute<720);
    assert.ok(afternoon.minute>=840 && afternoon.minute<1200);
  }
  assert.deepEqual(makeThoughtPlan(today,plan,()=>0.99),plan);
  const tomorrow=new Date(2026,11,20,10);
  const next=makeThoughtPlan(tomorrow,plan,()=>0.99);
  assert.equal(next.filter(slot=>plan.find(old=>old.id===slot.id).minute!==slot.minute).length,2);
  assert.deepEqual(next.slice(0,2),plan.slice(2,4));
  const longAbsence=makeThoughtPlan(new Date(2026,11,26,10),plan,()=>0.99);
  assert.equal(longAbsence[0].minute,plan[0].minute); // today's previous recurring alarm may already have fired
});

test('Android uses isolated recurring high-importance alarms, reuses permission and cancels only the thought IDs',async()=>{
  const store=memoryStore();
  pending=[{id:1001},{id:21301}];
  calls.length=0;
  assert.equal(thoughtRemindersEnabled(store),true);
  assert.equal((await syncNativeThoughtReminders(store,today)).status,'scheduled');
  assert.equal(pending.length,16);
  assert.equal(calls[0][1].importance,4);
  assert.equal(calls[0][1].sound,'bell2');
  const scheduled=calls[1][1];
  assert.equal(scheduled.length,14);
  assert.ok(scheduled.every(item=>item.extra.route==='thought-guide' && item.schedule.on && item.schedule.allowWhileIdle && item.autoCancel));
  assert.ok(scheduled.every(item=>item.title==='혹시 생각이 많지 않나요?'));
  calls.length=0;
  await syncNativeThoughtReminders(store,today);
  assert.deepEqual(calls,[]);
  saveThoughtRemindersEnabled(false,store);
  assert.equal((await syncNativeThoughtReminders(store,today)).status,'off');
  assert.deepEqual(pending.map(item=>item.id),[1001,21301]);
  saveThoughtRemindersEnabled(true,store);
  permission='denied';
  assert.equal((await syncNativeThoughtReminders(store,today)).status,'blocked');
  assert.deepEqual(pending.map(item=>item.id),[1001,21301]);
  permission='granted';
  await syncNativeThoughtReminders(store,today);
  assert.equal(pending.length,16);
});

test('only thought notification taps open the existing guide, and a cold web launch consumes its one-time route',async()=>{
  let opened=0;
  const handle=await listenForThoughtNotification(()=>opened++);
  listener({notification:{extra:{route:'/'}}});
  listener({notification:{extra:{route:'thought-guide'}}});
  assert.equal(opened,1);
  await handle.remove();
  const browser={location:{href:'https://example.com/human-os/?thought-guide=1&other=1'},history:{state:null,replaceState(_state,_title,url){ browser.location.href=url; }}};
  assert.equal(consumeThoughtRoute(browser),true);
  assert.equal(browser.location.href,'https://example.com/human-os/?other=1');
  assert.equal(consumeThoughtRoute(browser),false);
});

test('web alerts are sent once in their short delivery window and skip missed earlier reminders',async()=>{
  native=false;
  globalThis.Notification={permission:'granted'};
  const store=memoryStore();
  const plan=makeThoughtPlan(today,[],()=>0);
  store.setItem('human_os_thought_reminder_plan_v1',JSON.stringify(plan));
  assert.equal(dueThoughtSlot(plan,new Date(2026,11,19,9,0)).minute,540);
  assert.equal(dueThoughtSlot(plan,new Date(2026,11,19,9,2)),undefined);
  calls.length=0;
  const open=()=>{};
  await syncWebThoughtReminders(open,store,new Date(2026,11,19,9,0));
  await syncWebThoughtReminders(open,store,new Date(2026,11,19,9,1));
  assert.deepEqual(calls.map(call=>call[0]),['bell','web']);
  assert.deepEqual(calls[1][2].data,{route:'thought-guide'});
  assert.equal(calls[1][3],open);
  await syncWebThoughtReminders(open,store,new Date(2026,11,19,15,0));
  assert.equal(calls.length,2);
  saveThoughtRemindersEnabled(false,store);
  await syncWebThoughtReminders(open,store,new Date(2026,11,19,14,0));
  assert.equal(calls.length,2);
  native=true;
});

test('service worker opens the guide from both existing app window and closed web app, preserving other notification routes',async()=>{
  const handlers={};
  const scope='https://example.com/human-os/';
  const events=[];
  const app={url:scope,focus:async()=>events.push('focus'),postMessage:message=>events.push(message.type)};
  let windows=[app];
  const context=vm.createContext({URL, self:{registration:{scope},skipWaiting(){},addEventListener:(name,handler)=>{handlers[name]=handler;}},
    clients:{matchAll:async()=>windows,openWindow:async url=>events.push(url)}});
  const source=fs.readFileSync(new URL('../src/sw.js',import.meta.url),'utf8');
  const module=new vm.SourceTextModule(source,{context});
  const mockModule=new vm.SyntheticModule(['precacheAndRoute','cleanupOutdatedCaches','clientsClaim'],function(){
    for (const name of ['precacheAndRoute','cleanupOutdatedCaches','clientsClaim']) this.setExport(name,()=>{});
  },{context});
  await module.link(()=>mockModule);
  await module.evaluate();
  async function click(data) {
    let done;
    handlers.notificationclick({notification:{data,close:()=>events.push('close')},waitUntil:promise=>{done=promise;}});
    await done;
  }
  await click({route:'thought-guide'});
  assert.deepEqual(events,['close','focus','OPEN_THOUGHT_GUIDE']);
  windows=[];
  events.length=0;
  await click({route:'thought-guide'});
  assert.deepEqual(events,['close',scope+'?thought-guide=1']);
  events.length=0;
  await click({route:'/'});
  assert.deepEqual(events,['close',scope]);
});

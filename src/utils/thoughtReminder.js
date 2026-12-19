import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NATIVE_CHIME, playNotificationAudio } from './notificationAudio.js';
import { showWebNotification } from './pomodoroNotifications.js';
import { recoveryNotificationPermission } from './recoveryNotifications.js';

export const THOUGHT_ROUTE = 'thought-guide';
export const THOUGHT_OPEN_MESSAGE = 'OPEN_THOUGHT_GUIDE';
const ENABLED_KEY = 'human_os_thought_reminders_enabled_v1';
const PLAN_KEY = 'human_os_thought_reminder_plan_v1';
const WEB_DELIVERED_KEY = 'human_os_thought_reminder_web_delivery_v1';
const CHANNEL = 'humanos-thought-reminders-v1';
const FIRST_ID = 21400;
const WINDOWS = [[9 * 60, 12 * 60], [14 * 60, 20 * 60]];
const IDS = Array.from({length:14}, (_,i) => ({id:FIRST_ID+i}));
const TITLE = '혹시 생각이 많지 않나요?';
const BODY = '잠깐 가이드를 확인하고, 지금 할 수 있는 행동으로 돌아가요.';
let nativeOperations = Promise.resolve();

function dayKey(date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function thoughtRemindersEnabled(store = localStorage) {
  try { return store.getItem(ENABLED_KEY) !== 'off'; }
  catch { return true; }
}

export function saveThoughtRemindersEnabled(enabled, store = localStorage) {
  store.setItem(ENABLED_KEY, enabled ? 'on' : 'off');
}

// Keep today's times when the app is reopened, and refresh the next occurrence
// of a weekday after it passes. Recurring Android alarms also work if the app is closed.
export function makeThoughtPlan(now, previous = [], random = Math.random) {
  const slots = [];
  for (let offset=0; offset<7; offset++) {
    const date = new Date(now);
    date.setDate(date.getDate()+offset);
    const day = dayKey(date);
    const weekday = date.getDay()+1;
    WINDOWS.forEach(([start,end],index) => {
      const id = FIRST_ID+(weekday-1)*2+index;
      const saved = previous.find(item => item?.id === id && Number.isInteger(item.minute) &&
        item.minute >= start && item.minute < end && (item.day === day || offset === 0));
      const minute = saved?.minute ?? start+Math.floor(random()*(end-start));
      slots.push({id, day, weekday, minute});
    });
  }
  return slots;
}

function readPlan(now, store) {
  let previous;
  try { previous = JSON.parse(store.getItem(PLAN_KEY) || '[]'); } catch { previous = []; }
  const plan = makeThoughtPlan(now, Array.isArray(previous) ? previous : []);
  const value = JSON.stringify(plan);
  if (store.getItem(PLAN_KEY) !== value) store.setItem(PLAN_KEY,value);
  return plan;
}

function scheduleOn(slot) {
  return {weekday:slot.weekday, hour:Math.floor(slot.minute/60), minute:slot.minute%60, second:0};
}

export function isThoughtNotification(extra) {
  return extra?.route === THOUGHT_ROUTE;
}

export function listenForThoughtNotification(openGuide) {
  return LocalNotifications.addListener('localNotificationActionPerformed', action => {
    if (isThoughtNotification(action.notification?.extra)) openGuide();
  });
}

export function consumeThoughtRoute(browser = window) {
  const url = new URL(browser.location.href);
  if (url.searchParams.get(THOUGHT_ROUTE) !== '1') return false;
  url.searchParams.delete(THOUGHT_ROUTE);
  browser.history.replaceState(browser.history.state,'',url.href);
  return true;
}

export function syncNativeThoughtReminders(store = localStorage, now = new Date()) {
  const result = nativeOperations.then(async () => {
    const permission = await recoveryNotificationPermission();
    const enabled = thoughtRemindersEnabled(store);
    if (!enabled || permission !== 'granted') {
      // Cancel only this feature's IDs, including any delivered reminders.
      await LocalNotifications.cancel({notifications:IDS});
      return {permission, status:enabled ? 'blocked' : 'off'};
    }

    const plan = readPlan(now,store);
    const {notifications:pending} = await LocalNotifications.getPending();
    const missing = plan.filter(slot => {
      const current = pending.find(item => item.id === slot.id);
      const on = current?.schedule?.on;
      return !isThoughtNotification(current?.extra) ||
        Object.entries(scheduleOn(slot)).some(([key,value]) => on?.[key] !== value);
    });
    if (missing.length) {
      await LocalNotifications.createChannel({id:CHANNEL,name:'생각이 많아질 때',description:'하루 두 번 불규칙한 가이드 알림',
        importance:4,visibility:0,vibration:true,sound:NATIVE_CHIME});
      // Each weekday has two independently randomized times. The OS repeats
      // them while the app is closed, without storing overdue one-shot alarms.
      await LocalNotifications.schedule({notifications:missing.map(slot => ({
        id:slot.id,title:TITLE,body:BODY,channelId:CHANNEL,sound:NATIVE_CHIME,autoCancel:true,
        schedule:{on:scheduleOn(slot),allowWhileIdle:true},extra:{route:THOUGHT_ROUTE},
      }))});
    }
    return {permission,status:'scheduled'};
  });
  nativeOperations = result.catch(()=>{});
  return result;
}

export function dueThoughtSlot(plan, now) {
  const minute = now.getHours()*60+now.getMinutes();
  return plan.find(slot => slot.day === dayKey(now) && minute >= slot.minute && minute < slot.minute+2);
}

async function claimWebSlot(slot, store) {
  const claim = () => {
    const key = `${slot.day}:${slot.id}`;
    let delivered;
    try { delivered = JSON.parse(store.getItem(WEB_DELIVERED_KEY) || '[]'); } catch { delivered = []; }
    const today = (Array.isArray(delivered) ? delivered : []).filter(item => typeof item === 'string' && item.startsWith(slot.day+':'));
    if (today.includes(key) || !thoughtRemindersEnabled(store)) return false;
    store.setItem(WEB_DELIVERED_KEY,JSON.stringify([...today,key]));
    return true;
  };
  return navigator.locks?.request ? navigator.locks.request(WEB_DELIVERED_KEY,claim) : claim();
}

export async function syncWebThoughtReminders(openGuide, store = localStorage, now = new Date()) {
  const permission = await recoveryNotificationPermission();
  if (!thoughtRemindersEnabled(store)) return {permission,status:'off'};
  if (permission !== 'granted') return {permission,status:'blocked'};
  const slot = dueThoughtSlot(readPlan(now,store),now);
  const localPreview = import.meta.env?.VITE_FINANCE_LOCAL_PREVIEW === '1' &&
    ['localhost','127.0.0.1'].includes(location.hostname);
  if (!localPreview && slot && await claimWebSlot(slot,store)) {
    await Promise.all([playNotificationAudio(), showWebNotification(TITLE,{body:BODY,
      tag:`humanos-thought-${slot.day}-${slot.id}`,data:{route:THOUGHT_ROUTE},renotify:true},openGuide)]);
  }
  return {permission,status:'scheduled'};
}

export async function cancelWebThoughtReminders() {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) {
    const notifications = await registration.getNotifications();
    notifications.filter(item => isThoughtNotification(item.data)).forEach(item => item.close());
  }
}

export function syncThoughtReminders(openGuide) {
  return Capacitor.isNativePlatform() ? syncNativeThoughtReminders() : syncWebThoughtReminders(openGuide);
}

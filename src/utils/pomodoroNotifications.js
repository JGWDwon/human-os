import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NATIVE_CHIME, playNotificationAudio } from './notificationAudio.js';

const FOCUS_CHANNEL = 'pomodoro-alarm-v5';
const FOCUS_ALARM_KEY = 'human_os_focus_alarm_v2';
const FOCUS_IDS = [{id:1001},{id:1002}];
let focusOperations = Promise.resolve();
let lastFocusAlertAt = -Infinity;

export function focusAlertIsRecent(now = Date.now()) {
  const elapsed = now - lastFocusAlertAt;
  return elapsed >= 0 && elapsed < 5000;
}

export async function ensurePopupChannel() {
  if (!Capacitor.isNativePlatform()) return FOCUS_CHANNEL;
  await LocalNotifications.createChannel({
    id:FOCUS_CHANNEL, name:'뽀모도로 완료 알림',
    description:'집중 완료 시 헤드업 팝업과 전용 종소리',
    importance:4, visibility:1, vibration:true, lights:true, sound:NATIVE_CHIME,
  });
  return FOCUS_CHANNEL;
}

function queueFocusOperation(operation) {
  const result = focusOperations.then(operation);
  focusOperations = result.catch(()=>{});
  return result;
}

function saveAlarmStatus(endTime, status) {
  try { localStorage.setItem(FOCUS_ALARM_KEY,JSON.stringify({endTime,status})); }
  catch { /* The native alarm remains the default owner for legacy sessions. */ }
}

function readAlarmStatus(endTime) {
  try {
    const saved = JSON.parse(localStorage.getItem(FOCUS_ALARM_KEY) || 'null');
    return saved?.endTime === endTime ? saved.status : null;
  } catch { return null; }
}

export function cancelFocusNotifications() {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  return queueFocusOperation(()=>LocalNotifications.cancel({notifications:FOCUS_IDS})).catch(()=>{});
}

export function scheduleFocusNotification({endTime,title,body,isCurrent}) {
  if (!Capacitor.isNativePlatform() || !isCurrent()) return Promise.resolve(false);
  saveAlarmStatus(endTime,'pending');
  return queueFocusOperation(async () => {
    if (!isCurrent()) return false;
    try {
      await LocalNotifications.cancel({notifications:FOCUS_IDS});
      let permission = await LocalNotifications.checkPermissions();
      if (permission.display === 'prompt' || permission.display === 'prompt-with-rationale') {
        permission = await LocalNotifications.requestPermissions();
      }
      if (permission.display !== 'granted') {
        saveAlarmStatus(endTime,'failed');
        return false;
      }
      const channelId = await ensurePopupChannel();
      if (!isCurrent()) return false;
      await LocalNotifications.schedule({notifications:[{
        id:1001,title,body,schedule:{at:new Date(endTime),allowWhileIdle:true},
        channelId,sound:NATIVE_CHIME,vibrationPattern:[200,100,200,100,400],
        actionTypeId:'OPEN_APP',extra:{route:'/'}
      }]});
      saveAlarmStatus(endTime,'scheduled');
      return true;
    } catch (error) {
      saveAlarmStatus(endTime,'failed');
      console.warn('Focus alarm was not scheduled:',error);
      return false;
    }
  });
}

export async function showWebNotification(title, options, onClick) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  // The app owns the custom chime; the web notification is silent to avoid two sounds.
  const notice = {...options,silent:true};
  delete notice.vibrate;
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) {
      await registration.showNotification(title,notice);
      return;
    }
  } catch { /* Fall back to a page notification. */ }
  try {
    const notification = new Notification(title,notice);
    if (onClick) notification.onclick = () => { window.focus(); notification.close(); onClick(); };
  } catch { /* The in-app chime can still play. */ }
}

export async function notifyImmediateCompletion({id,title,body,icon},playBell = playNotificationAudio,cancelled) {
  if (id === 1002 || id === 1015) lastFocusAlertAt = Date.now();
  if (Capacitor.isNativePlatform()) {
    try {
      await cancelled;
      if ((await LocalNotifications.checkPermissions()).display === 'granted') {
        const channelId = await ensurePopupChannel();
        await LocalNotifications.cancel({notifications:[{id}]}).catch(()=>{});
        await LocalNotifications.schedule({notifications:[{id,title,body,channelId,sound:NATIVE_CHIME,
          actionTypeId:'OPEN_APP',extra:{route:'/'}}]});
        return; // The native channel owns both popup and sound.
      }
    } catch (error) { console.warn('Completion notification failed:',error); }
    await playBell();
    return;
  }
  await Promise.all([playBell(),showWebNotification(title,{body,icon,tag:`humanos-complete-${id}`,renotify:true})]);
}

export async function notifyScheduledFocusCompletion({endTime,title,body,icon,catchUp},playBell = playNotificationAudio) {
  const elapsed = Date.now() - endTime;
  if (elapsed >= 0 && elapsed < 5000) lastFocusAlertAt = Date.now();
  if (Capacitor.isNativePlatform()) {
    await focusOperations;
    // A session from the previous app version already has an OS alarm.
    if (readAlarmStatus(endTime) !== 'failed') return;
    saveAlarmStatus(endTime,'fallback');
    return notifyImmediateCompletion({id:1002,title,body},playBell);
  }
  if (readAlarmStatus(endTime) === 'web-completed') return;
  saveAlarmStatus(endTime,'web-completed');
  await Promise.all([
    catchUp ? Promise.resolve() : playBell(),
    showWebNotification(title,{body,icon,tag:`pomodoro-${endTime}`,requireInteraction:true})
  ]);
}

export function notifyFinanceCompletion(cancelled,playBell,subject = '재무') {
  return notifyImmediateCompletion({id:1015,title:subject+' 복습 완료',body:'복습 기록을 저장했어요.'},playBell,cancelled);
}

export async function retireRestTimer(store = localStorage) {
  if (store.getItem('human_os_timer_mode_v1') === 'rest') store.setItem('human_os_timer_mode_v1','review');
  store.removeItem('human_os_rest_timer_v1');
  store.removeItem('human_os_rest_preset');
  if (Capacitor.isNativePlatform()) {
    return LocalNotifications.cancel({notifications:[{id:1013},{id:1014}]}).catch(()=>{});
  }
  return Promise.resolve();
}

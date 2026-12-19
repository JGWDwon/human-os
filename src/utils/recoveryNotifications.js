import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NATIVE_CHIME, playNotificationAudio } from './notificationAudio.js';
import { focusAlertIsRecent, showWebNotification } from './pomodoroNotifications.js';

const channelId = 'humanos-recovery-headsup-v3';
const quietChannelId = 'humanos-recovery-quiet-v1';
const notificationId = 21301;
const title = '회복지원이 켜졌어요';
const body = '앱에서 감지한 상황과 대응법을 확인할 수 있어요.';

export async function recoveryNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    const { display } = await LocalNotifications.checkPermissions();
    return display;
  }
  return typeof Notification !== 'undefined' ? Notification.permission : 'unavailable';
}

export async function allowRecoveryNotifications() {
  const permission = await recoveryNotificationPermission();
  if (permission === 'granted' || permission === 'unavailable') return permission;
  if (Capacitor.isNativePlatform()) {
    const { display } = await LocalNotifications.requestPermissions();
    return display;
  }
  return Notification.requestPermission();
}

export async function notifyRecovery() {
  try {
    if (Capacitor.isNativePlatform()) {
      if (await recoveryNotificationPermission() !== 'granted') return;
      let selectedChannel = channelId;
      if (Capacitor.getPlatform() === 'android') {
        // Android preserves existing channel importance. A new channel upgrades the previous low-importance alert.
        await LocalNotifications.createChannel({id:channelId,name:'회복지원 팝업',importance:4,vibration:true,visibility:0,sound:NATIVE_CHIME});
        if (focusAlertIsRecent() && LocalNotifications.listChannels) {
          const {channels} = await LocalNotifications.listChannels().catch(()=>({channels:[]}));
          if (channels?.some(channel=>channel.id === quietChannelId)) selectedChannel = quietChannelId;
        }
      }
      // An already-delivered notification with the same ID would otherwise update silently.
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] }).catch(() => {});
      await LocalNotifications.schedule({notifications:[{id:notificationId,title,body,channelId:selectedChannel,
        ...(selectedChannel === channelId ? {sound:NATIVE_CHIME} : {})}]});
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      await Promise.all([
        playNotificationAudio(),
        showWebNotification(title,{body,tag:channelId,renotify:true})
      ]);
    }
  } catch { /* In-app notice remains available. */ }
}

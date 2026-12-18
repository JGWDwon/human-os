import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const channelId = 'humanos-recovery-headsup-v2';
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
      if (Capacitor.getPlatform() === 'android') {
        // Android preserves existing channel importance. A new channel upgrades the previous low-importance alert.
        await LocalNotifications.createChannel({ id: channelId, name: '회복지원 팝업', importance: 4, vibration: true, visibility: 0 });
      }
      // An already-delivered notification with the same ID would otherwise update silently.
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] }).catch(() => {});
      await LocalNotifications.schedule({ notifications: [{ id: notificationId, title, body, channelId }] });
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration?.active) {
        await registration.showNotification(title, { body, tag: channelId, renotify: true });
      } else {
        new Notification(title, { body, tag: channelId, renotify: true });
      }
    }
  } catch { /* In-app notice remains available. */ }
}

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const channelId = 'humanos-recovery';
const title = '회복지원이 켜졌어요';
const body = '앱에서 감지한 상황과 대응법을 확인할 수 있어요.';

export async function allowRecoveryNotifications() {
  if (Capacitor.isNativePlatform()) {
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted';
  }
  return typeof Notification !== 'undefined' && await Notification.requestPermission() === 'granted';
}

export async function notifyRecovery() {
  try {
    if (Capacitor.isNativePlatform()) {
      if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({ id: channelId, name: '회복지원', importance: 2, vibration: false });
      }
      await LocalNotifications.schedule({ notifications: [{ id: 21301, title, body, channelId }] });
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration?.active) {
        await registration.showNotification(title, { body, tag: channelId, silent: true });
      } else {
        new Notification(title, { body, tag: channelId, silent: true });
      }
    }
  } catch { /* In-app notice remains available. */ }
}

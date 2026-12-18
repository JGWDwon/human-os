import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export async function ensurePopupChannel() {
  const channelId = 'pomodoro-alarm-v4';
  if (!Capacitor.isNativePlatform()) return channelId;
  try {
    await LocalNotifications.createChannel({
      id: channelId,
      name: 'Pomodoro Alarm (무음 뚫는 강제 알람)',
      description: '알람 완료 시 무음/방해금지 모드에서도 강제로 슬라이드 팝업과 소리가 울리는 채널',
      importance:5, visibility:1, vibration:true, lights:true, sound:'bell2',
    }).catch(() => {});
  } catch (error) { console.warn('Failed to create popup channel:',error); }
  return channelId;
}

export async function notifyFinanceCompletion(cancelled, playBell, subject = '재무') {
  if (Capacitor.isNativePlatform()) {
    try {
      await cancelled;
      if ((await LocalNotifications.checkPermissions()).display === 'granted') {
        const channelId = await ensurePopupChannel();
        await LocalNotifications.cancel({notifications:[{id:1015}]}).catch(() => {});
        await LocalNotifications.schedule({notifications:[{id:1015,title:subject + ' 복습 완료',body:'복습 기록을 저장했어요.',channelId,sound:'bell2'}]});
        return;
      }
    } catch (error) { console.warn('Finance completion notification failed:',error); }
  }
  await playBell();
}

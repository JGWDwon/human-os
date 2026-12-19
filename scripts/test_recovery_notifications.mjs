import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

let native = true;
let permission = 'prompt';
const calls = [];
mock.module('../src/utils/notificationAudio.js', {namedExports:{
  NATIVE_CHIME:'bell2', playNotificationAudio:async()=>calls.push(['bell'])
}});
mock.module('@capacitor/core', { namedExports: { Capacitor: {
  isNativePlatform: () => native,
  getPlatform: () => native ? 'android' : 'web',
} } });
mock.module('@capacitor/local-notifications', { namedExports: { LocalNotifications: {
  checkPermissions: async () => ({ display: permission }),
  requestPermissions: async () => { calls.push('request'); permission = 'granted'; return { display: permission }; },
  createChannel: async channel => calls.push(['channel',channel]),
  listChannels: async () => ({channels:[{id:'humanos-recovery-quiet-v1'}]}),
  cancel: async options => calls.push(['cancel',options]),
  schedule: async options => calls.push(['schedule',options]),
} } });

const { allowRecoveryNotifications, recoveryNotificationPermission, notifyRecovery } = await import('../src/utils/recoveryNotifications.js');
const {notifyImmediateCompletion}=await import('../src/utils/pomodoroNotifications.js');

test('native permission is read from the OS and granting once never prompts again', async () => {
  assert.equal(await recoveryNotificationPermission(),'prompt');
  assert.equal(await allowRecoveryNotifications(),'granted');
  assert.equal(await recoveryNotificationPermission(),'granted');
  assert.equal(await allowRecoveryNotifications(),'granted');
  assert.deepEqual(calls,['request']);
  permission = 'denied';
  assert.equal(await recoveryNotificationPermission(),'denied');
});

test('Android alerts use a new high-importance channel and replace the prior delivered alert', async () => {
  calls.length = 0;
  await notifyRecovery();
  assert.deepEqual(calls,[]);
  permission = 'granted';
  await notifyRecovery();
  await notifyRecovery();
  assert.deepEqual(calls.map(call => call[0]),['channel','cancel','schedule','channel','cancel','schedule']);
  const channel = calls[0][1];
  assert.equal(channel.importance,4);
  assert.equal(channel.sound,'bell2');
  assert.notEqual(channel.id,'humanos-recovery');
  const sent = calls[2][1].notifications[0];
  assert.equal(sent.channelId,channel.id);
  assert.equal(sent.sound,'bell2');
  assert.equal(calls[1][1].notifications[0].id,sent.id);
  assert.equal(calls[4][1].notifications[0].id,sent.id);
});

test('on the web the existing permission is reused and repeated notifications can alert again', async () => {
  native = false;
  calls.length = 0;
  globalThis.Notification = class {
    static permission = 'default';
    static async requestPermission() { this.permission = 'granted'; calls.push('request'); return this.permission; }
    constructor(title,options) { calls.push([title,options]); }
  };
  assert.equal(await recoveryNotificationPermission(),'default');
  assert.equal(await allowRecoveryNotifications(),'granted');
  assert.equal(await recoveryNotificationPermission(),'granted');
  assert.equal(await allowRecoveryNotifications(),'granted');
  await notifyRecovery();
  assert.deepEqual(calls.slice(0,2),['request',['bell']]);
  assert.equal(calls.length,3);
  assert.equal(calls[2][1].renotify,true);
  assert.equal(calls[2][1].silent,true);
});

test('recovery triggered by a just-completed native focus reuses the focus sound and posts a quiet popup',async()=>{
  native=true;
  permission='granted';
  await notifyImmediateCompletion({id:1002,title:'집중 완료',body:'30분'},async()=>calls.push(['bell']));
  calls.length=0;
  await notifyRecovery();
  assert.deepEqual(calls.map(c=>c[0]),['channel','cancel','schedule']);
  const notification=calls[2][1].notifications[0];
  assert.equal(notification.channelId,'humanos-recovery-quiet-v1');
  assert.equal(notification.sound,undefined);
});

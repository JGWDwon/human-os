import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CHIME_URL,playNotificationAudio} from '../src/utils/notificationAudio.js';

test('the source, public, and APK use the exact same supplied MP3',()=>{
  const files=['src/assets/bell2.mp3','public/bell2.mp3','android/app/src/main/res/raw/bell2.mp3'];
  const hashes=files.map(file=>createHash('sha256').update(readFileSync(new URL('../'+file,import.meta.url))).digest('hex'));
  assert.ok(hashes.every(hash=>hash==='f3bdaee9339d1e6b4cca8b65746886ba9804f1fe005ef6517178e7af904b3e33'));
  assert.ok(CHIME_URL.endsWith('/assets/bell2.mp3'));
  const viteConfig=readFileSync(new URL('../vite.config.js',import.meta.url),'utf8');
  assert.match(viteConfig,/globPatterns:\s*\[.*mp3/);
  const receiver=readFileSync(new URL('../android/app/src/main/java/com/humanos/app/PomodoroAlarmReceiver.java',import.meta.url),'utf8');
  assert.match(receiver,/nm\.notify\(1002, builder\.build\(\)\);\s*notificationPosted = true;/);
  assert.match(receiver,/if \(!notificationPosted\) \{\s*try \{\s*PomodoroAlarmHelper\.playAlarmSound/);
  assert.equal((receiver.match(/PomodoroAlarmHelper\.playAlarmSound\(/g)||[]).length,1);
});

test('a running chime is never repeated, and Web Audio is used only after HTML playback fails',async()=>{
  let now=10000;
  let fail=false;
  let current;
  const calls=[];
  mock.method(Date,'now',()=>now);
  globalThis.Audio=class {
    constructor(url){this.url=url;this.events={}; current=this;}
    addEventListener(type,handler){this.events[type]=handler;}
    async play(){calls.push(['html',this.url]); if (fail) throw Error('synthetic autoplay failure');}
  };
  const ctx={
    state:'running',
    decodeAudioData:async()=>({decoded:true}),
    createBufferSource:()=>({connect(){},start(){calls.push(['fallback']);}}),
    destination:{}
  };
  globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
  globalThis.window={};
  await playNotificationAudio(ctx);
  await playNotificationAudio(ctx);
  now+=3000;
  await playNotificationAudio(ctx);
  assert.deepEqual(calls,[['html',CHIME_URL]]);
  current.events.ended();
  now+=3000;
  fail=true;
  await playNotificationAudio(ctx);
  assert.deepEqual(calls,[['html',CHIME_URL],['html',CHIME_URL],['fallback']]);
  mock.restoreAll();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const app=read('src/App.jsx'), timer=read('src/components/PomodoroTracker.jsx'), forest=read('src/components/ForestPixelMap.jsx'), css=read('src/stage6.css');
test('timeline uses native modal and retains manual form',()=>{
 assert.match(timer,/timelineDialog.current\?\.showModal\(\)/);
 assert.match(timer,/<dialog ref=\{timelineDialog\}[\s\S]*?onSubmit=\{handleManualSubmit\}[\s\S]*?<\/dialog>/);
 assert.equal((timer.match(/className="glass-panel hos-timeline"/g)||[]).length,1);
});
test('daily record uses same calendar state via full width host',()=>{
 assert.match(app,/dailyHost=\{dailyHost\}/);
 assert.match(app,/<div className="hos-daily-host" ref=\{setDailyHost\} \/>/);
 assert.match(forest,/dailyHost && createPortal\([\s\S]*?dailyHost\)\}/);
 assert.equal((forest.match(/className="glass-panel hos-life-log"/g)||[]).length,1);
 assert.match(css,/\.hos6-home-grid > :is\(\.hos-daily-host,\.hos6-coach\)\{grid-column:1\/-1/);
});
test('daily record uses two diary columns with narrow-screen fallback',()=>{
 assert.match(forest,/hos-daily-meta[\s\S]*?hos-diary-quick-column[\s\S]*?hos-diary-list-column/);
 assert.match(css,/\.hos-daily-host \.hos-diary-v132\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:760px\)\{\.hos6-shell \.hos-daily-host \.hos-diary-v132\{grid-template-columns:minmax\(0,1fr\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/App.jsx'), timer=read('src/components/PomodoroTracker.jsx'), forest=read('src/components/ForestPixelMap.jsx');
test('PC analysis is available inside settings and stays outside the study room',()=>{
  assert.match(app,/settingsVisited && <div hidden=\{activeView !== 'settings'\}/);
  assert.match(app,/aria-label="PC에서 분석하기"[\s\S]*?<RelayPanel \/>/);
  assert.match(app,/hidden=\{activeView !== 'main'\}/);
  assert.doesNotMatch(app,/setActiveView\('coach'\)/);
});
test('timeline retains existing manual add and delete inside modal',()=>{const dialog=timer.slice(timer.indexOf('<dialog ref={timelineDialog}'),timer.indexOf('</dialog>'));assert.match(dialog,/handleDeleteTimestamp/);assert.match(dialog,/handleManualSubmit/);assert.match(dialog,/timelineDialog.current\?\.close/);assert.doesNotMatch(timer,/className="hos-study-log hos-timeline-toggle"/);});
test('legacy reflection retained and quick entry editing preserves reflection',()=>{assert.match(forest,/diaryPayload\(parts.reflection,\[\.\.\.parts.entries,entry\]\)/);assert.match(forest,/diaryPayload\(parts.reflection,updateDiaryEntry/);assert.match(forest,/기존 회고 보기/);assert.doesNotMatch(forest,/aria-label="하루 마무리 회고"/);});

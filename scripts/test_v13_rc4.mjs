import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const app=read('src/App.jsx'), timer=read('src/components/PomodoroTracker.jsx'), forest=read('src/components/ForestPixelMap.jsx'), css=read('src/stage6.css');
test('goal banner uses original metrics and details in header portal',()=>{
  assert.match(app, /<header[\s\S]*?className="hos-goal-host" ref=\{setGoalHost\}[\s\S]*?<\/header>/);
  assert.match(app,/goalHost=\{goalHost\}/);
  assert.match(timer,/createPortal\(<section className="glass-panel hos-goal-surface"[\s\S]*?목표 세부 단계 및 남은 시간[\s\S]*?<\/details><\/section>, goalHost\)/);
  assert.equal((timer.match(/className="glass-panel hos-goal-surface"/g)||[]).length,1);
});
test('home restores independent columns and log directly below calendar',()=>{
  assert.match(app,/className="hos-focus-column"[\s\S]*?<PomodoroTracker[\s\S]*?className="hos6-coach"[\s\S]*?className="hos-context-column"[\s\S]*?<ForestPixelMap/);
  assert.match(forest,/className="glass-panel hos-calendar"[\s\S]*?<\/section>[\s\S]*?className="glass-panel hos-life-log"/);
  assert.doesNotMatch(css,/\.hos6-home-grid :is\(\.hos-focus-column,\.hos-context-column,\.hos-study,\.hos-forest\)\{display:contents/);
  assert.match(css,/\.hos6-home-grid :is\(\.hos-focus-column,\.hos-context-column,\.hos-study,\.hos-forest\)\{display:flex!important/);
});
test('all four timer mode controls have a four-column selector',()=>{
  const modes=timer.slice(timer.indexOf('className="hos-mode"'),timer.indexOf('className="hos-timer"'));
  for(const mode of ['lecture','review','meal','rest'])assert.ok(modes.includes(`handleSwitchMode('${mode}')`));
  assert.match(css,/\.hos-study-focus \.hos-mode>div\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/);
});
test('mobile home remains single column, RC3 sleep rules retained',()=>{
  assert.match(css,/@media\(max-width:760px\)\{\.hos6-shell \.hos6-home-grid\{grid-template-columns:minmax\(0,1fr\)!important/);
  assert.match(css,/\.hos-sleep-v133/);
  assert.match(css,/\.hos-diary-v132/);
});

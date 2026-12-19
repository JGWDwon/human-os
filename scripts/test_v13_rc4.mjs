import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const app=read('src/App.jsx'), timer=read('src/components/PomodoroTracker.jsx'), forest=read('src/components/ForestPixelMap.jsx'), css=read('src/stage6.css');
test('goal banner shows daily and weekly gauges in the header portal',()=>{
  assert.match(app, /<header[\s\S]*?className="hos-goal-host" ref=\{setGoalHost\}[\s\S]*?<\/header>/);
  assert.match(app,/goalHost=\{goalHost\}/);
  assert.match(timer,/createPortal\([\s\S]*?오늘 공부시간[\s\S]*?이번 주 공부시간[\s\S]*?goalHost\)/);
  assert.doesNotMatch(timer,/학습 목표 상세|목표 세부 단계 및 남은 시간/);
  assert.equal((timer.match(/className="glass-panel hos-goal-surface"/g)||[]).length,1);
});
test('home preserves independent top columns and moves daily record below both',()=>{
  assert.match(app,/className="hos-focus-column"[\s\S]*?<PomodoroTracker[\s\S]*?className="hos-context-column"[\s\S]*?<ForestPixelMap[\s\S]*?className="hos-daily-host"/);
  assert.match(forest,/dailyHost && createPortal\(<div className="glass-panel hos-life-log"[\s\S]*?dailyHost\)\}/);
  assert.match(css,/\.hos6-home-grid :is\(\.hos-focus-column,\.hos-context-column,\.hos-study,\.hos-forest\)\{display:flex!important/);
});
test('lecture, review and meal controls have a three-column selector without standalone rest recording',()=>{
  const modes=timer.slice(timer.indexOf('className="hos-mode"'),timer.indexOf('className="hos-timer"'));
  for(const mode of ['lecture','review','meal'])assert.ok(modes.includes(`handleSwitchMode('${mode}')`));
  assert.doesNotMatch(modes,/handleSwitchMode\('rest'\)/);
  assert.doesNotMatch(timer,/startStandaloneRest|scheduleRest|finishRest|휴식 시작/);
  assert.match(css,/\.hos-study-focus \.hos-mode>div\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
});
test('mobile home remains single column, RC3 sleep rules retained',()=>{
  assert.match(css,/@media\(max-width:760px\)\{\.hos6-shell \.hos6-home-grid\{grid-template-columns:minmax\(0,1fr\)!important/);
  assert.match(css,/\.hos-sleep-v133/);
  assert.match(css,/\.hos-diary-v132/);
});

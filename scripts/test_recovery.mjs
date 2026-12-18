import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storage } from '../src/utils/storage.js';
import { DEFAULT_RECOVERY, evaluateRecovery, latestStudyRun, matchingNotices, readSleepInterval, recoveryStudyDays, recoveryStudyTimeline,
  DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT } from '../src/utils/recovery.mjs';
import { RECOVERY_KEY, claimRecoveryNotices, markRecoveryOpened, readRecovery, saveRecoverySettings, startManualRecovery, stopRecovery } from '../src/utils/recoveryStorage.mjs';
import { addMealPreset, changeMealPresets, MEAL_PRESETS, mealSource, readMealPresets } from '../src/utils/mealPresets.mjs';
import { minute } from '../src/utils/time-model.mjs';
import { encodeSnapshot, decodeSnapshot } from '../src/utils/relayCodec.mjs';

const date = '2026-12-17';
const yesterday = '2026-12-16';
const nowMinute = minute(date, '18:00');
const enabled = { ...DEFAULT_RECOVERY, enabled: true, wakeLimit: '08:00', sleepMin: 420, study: true };
const shortSleep = { bedTime: '03:00', wakeTime: '08:30', bedDateType: 'same', bedDate: date, wakeDate: date };
const runOf = (rows, gap = 120) => latestStudyRun({ [date]: { timestamps: rows } }, date, nowMinute, gap);
const row = (startTime, endTime, minutes, subject = '재무', other = {}) =>
  ({ startTime, endTime, minutes, subject, activityType: 'review', ...other });
const evaluate = (log, settings = enabled, rows = []) => evaluateRecovery({
  date, nowMinute, log, settings, records: { [date]: { timestamps: rows } },
});

function memoryStore() {
  const map = new Map();
  return {
    getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key), clear: () => map.clear(),
  };
}

function serialLock() {
  let pending = Promise.resolve();
  return { request(_name, action) {
    const next = pending.then(action);
    pending = next.catch(() => {});
    return next;
  } };
}

test('equal boundaries are clear and only directly observed late or short records match', () => {
  const equal = evaluate({ ...shortSleep, bedTime: '01:00', wakeTime: '08:00' });
  assert.equal(equal.wake.state, 'clear');
  assert.equal(equal.sleep.state, 'clear');
  const both = evaluate(shortSleep);
  assert.equal(both.wake.measurement, '08:30');
  assert.equal(both.sleep.measurement, 330);
  assert.deepEqual(matchingNotices(both, { date, kind: 'sleep' }, date, nowMinute), ['wake', 'sleep']);
});

test('sleep reuses waking-day boundaries and rejects missing, inconsistent or future intervals', () => {
  const overnight = { bedTime: '23:30', wakeTime: '06:30', bedDateType: 'prev', bedDate: yesterday, wakeDate: date };
  assert.equal(readSleepInterval(date, overnight, nowMinute).minutes, 420);
  assert.equal(evaluate(overnight).sleep.state, 'clear');
  for (const log of [null, { wakeTime: '09:00' }, { ...overnight, bedDate: date },
    { ...overnight, wakeDate: yesterday }, { ...overnight, bedDateType: 'same' },
    { ...overnight, bedTime: '25:30' }, { ...shortSleep, wakeTime: '23:30' }]) {
    const result = evaluate(log);
    assert.equal(result.sleep.state, 'unknown');
  }
  assert.equal(evaluate({ wakeTime: '09:00' }).wake.state, 'matched');
  assert.equal(evaluate({ ...overnight, wakeDate: yesterday }).wake.state, 'unknown');
  assert.equal(evaluate({ ...shortSleep, wakeTime: '23:30' }).wake.state, 'unknown');
  assert.equal(evaluate({ ...shortSleep, bedTime: '02:00' }).wake.key, evaluate(shortSleep).wake.key);
  assert.equal(evaluate(shortSleep, { ...enabled, wakeLimit: '', sleepMin: null }).wake.state, 'unknown');
  assert.equal(evaluate(shortSleep, { ...enabled, enabled: false }).sleep.state, 'disabled');
});

test('same-subject minutes exclude breaks and reset exactly at the configured gap or an actual other subject', () => {
  let s = runOf([row('08:00','09:00',60), row('09:10','10:10',60), row('10:20','11:20',60)]);
  assert.deepEqual([s.minutes,s.elapsed], [180,200]);
  s = runOf([row('08:00','09:30',90), row('11:30','13:00',90)]);
  assert.equal(s.minutes, 90);
  s = runOf([row('08:00','09:30',90), row('11:29','12:59',90)]);
  assert.deepEqual([s.minutes,s.elapsed], [180,299]);
  s = runOf([row('08:00','09:30',90), row('10:00','10:30',30,'행소'), row('11:00','12:30',90)]);
  assert.equal(s.minutes, 90);
});

test('lecture sessions neither count nor connect separate review periods', () => {
  const lecture = (start,end,minutes) => row(start,end,minutes,'재무',{activityType:'lecture'});
  const study = runOf([lecture('08:00','10:00',120),row('10:10','11:10',60)]);
  assert.equal(study.minutes,60);
  assert.equal(runOf([lecture('08:00','11:00',180)]),null);
  assert.equal(runOf([row('08:00','09:30',90),lecture('09:35','10:05',30),row('10:10','11:40',90)]).minutes,90);
  assert.equal(runOf([row('08:00','09:30',90),row('09:40','11:10',90)]).minutes,180);
  const result=evaluate(shortSleep,enabled,[lecture('14:55','16:55',120),row('16:55','17:55',60)]);
  assert.equal(result.study.state,'clear');
  assert.deepEqual(matchingNotices(result,{kind:'study',date,endTime:'17:55',minutes:60,subject:'재무',activityType:'review'},date,nowMinute),[]);
});

test('study segments cross midnight and dated records keep the same chain', () => {
  const records = {
    [yesterday]: { timestamps: [row('21:00','22:30',90)] },
    [date]: { timestamps: [row('22:45','00:00',75), row('00:10','00:25',15)] },
  };
  const study = latestStudyRun(records, date, nowMinute, 120);
  assert.equal(study.minutes, 180);
  assert.equal(study.elapsed, 205);
  const midnight = latestStudyRun({ [date]: { timestamps: [row('23:00','00:00',60)] } }, date, nowMinute, 120);
  assert.equal(midnight.minutes, 60);
});

test('duplicate segments, finance identifiers and same-subject overlaps do not double count', () => {
  const first = row('08:00','09:00',60,'재무',{ focusSegmentId: 'shared' });
  const finance = row('08:40','09:40',60,'재무',{ financeSession: { sessionId: 'finance' } });
  const study = runOf([first, { ...first }, finance, { ...finance }, row('08:00','09:00',60)]);
  assert.equal(study.minutes, 100);
  assert.equal(study.id, 'shared');
  assert.equal(runOf([first, { ...first, endTime:'08:59', minutes:59 }]), null);
  assert.equal(runOf([first, row('08:45','09:30',45,'행소')]), null);
});

test('unreliable timing or old fallback quantities stay unknown and an unrelated earlier issue can expire', () => {
  const actual = row('13:00','14:00',60);
  for (const bad of ['2026-12-17T13:30:00', row('13:00','14:00',25),
    row('13:00','14:00',60,''), { ...actual, activityType:null }]) {
    assert.equal(runOf([bad, actual]), null);
  }
  assert.equal(runOf(['2026-12-17T09:00:00', actual]).minutes, 60);
  assert.equal(runOf([row('13:00','14:00',59,'재무',{focusSegmentId:'rounded'})]).minutes, 59);
  assert.equal(runOf([actual, row('12:45','13:00',15,'재무',{activityType:'meal'})]).minutes, 60);
  assert.equal(runOf([row('17:30','18:30',60)]), null);
});

test('study alerts only on recent saved focus and imports or historic edits do not fire alerts', () => {
  const records = [row('14:30','15:30',60), row('15:40','16:40',60), row('16:55','17:55',60)];
  const result = evaluate(shortSleep, enabled, records);
  const event = { kind:'study', date, endTime:'17:55', minutes:60, subject:'재무' };
  assert.deepEqual(matchingNotices(result, event, date, nowMinute), ['study']);
  assert.deepEqual(matchingNotices(result, event, date, minute(date,'18:06')), []);
  assert.deepEqual(matchingNotices(result, { ...event, endTime:'16:40' }, date, nowMinute), []);
  for (const stale of [{ kind:'sleep', date:yesterday }, { kind:'meal', date }, { date }, { kind:'study', date }]) {
    assert.deepEqual(matchingNotices(result, stale, date, nowMinute), []);
  }
  const amended = evaluate(shortSleep, enabled, records.slice(0,2));
  assert.notEqual(amended.study.state, 'matched');
  assert.deepEqual(matchingNotices(amended, event, date, nowMinute), []);
});

test('two simultaneous tabs claim the same notice only once and a reload does not claim it again', async () => {
  const store = memoryStore();
  const locks = serialLock();
  const items = [{ rule:'wake', key:'wake-today' }, { rule:'sleep', key:'sleep-today' }];
  await saveRecoverySettings(() => enabled, store, locks);
  const both = await Promise.all([
    claimRecoveryNotices(() => items, store, locks), claimRecoveryNotices(() => items, store, locks),
  ]);
  assert.deepEqual(both, [items, []]);
  assert.deepEqual(await claimRecoveryNotices(() => items, store, locks), []);
  assert.deepEqual(await claimRecoveryNotices(() => items, store, null), []);
  await saveRecoverySettings(previous => ({ ...previous, enabled:false }), store, locks);
  assert.deepEqual(await claimRecoveryNotices(() => [{key:'new'}], store, locks), []);
});

test('existing record entry points emit recovery details only for changed sleep or saved focus', () => {
  globalThis.localStorage = memoryStore();
  const events = [];
  globalThis.window = { dispatchEvent: event => events.push(event) };
  storage.saveDailyLog(date, { bedTime:'03:00', wakeTime:'08:30' });
  storage.saveDailyLog(date, { bedTime:'03:00', wakeTime:'08:30' });
  storage.saveDailyLog(date, { satisfaction:'mid' });
  const lunch = storage.addMeal(date, '12:00', '12:25', 25, '직접 입력');
  storage.addMeal(date, '18:00', '18:15', 15, '');
  storage.updateMeal(date, lunch.id, { menu:'다른 메뉴' });
  storage.updateMeal(date, lunch.id, { menu:'다른 메뉴' });
  storage.addCustomPomodoro(date, '17:55', 60, '16:55', '재무', 'review');
  storage.deletePomodoroTimestamp(date, 0);
  assert.deepEqual(events.filter(event => event.type === DAILY_LOG_EVENT).map(event => event.detail.kind),
    ['sleep',undefined,undefined]);
  assert.deepEqual(events.filter(event => event.type === RECOVERY_RECORD_EVENT).map(event => event.detail?.kind),
    ['study',undefined]);
  assert.equal(storage.getMealsByDate(date).length, 2);
  assert.deepEqual(events.filter(event => event.type === 'meals-updated').map(event => event.detail?.kind),
    ['meal', 'meal', 'meal', undefined]);
});

test('meal detection distinguishes the existing quick presets, a different named meal and missing data', () => {
  const first = { id:'known', endTime:'17:50', menu:MEAL_PRESETS[0].value };
  const other = { id:'other', endTime:'17:55', menu:'비빔밥' };
  const blank = { id:'blank', endTime:'17:59', menu:' ' };
  const evalMeal = (meals, settings = enabled) => evaluateRecovery({ date, nowMinute, settings, meals });
  assert.equal(mealSource(' 아몬드， 닭가슴살 ,계란찜'), 'registered');
  assert.equal(evalMeal([blank]).meal.state, 'unknown');
  assert.equal(evalMeal([first, blank]).meal.state, 'clear');
  assert.equal(evalMeal([other], { ...enabled, meal:false }).meal.state, 'disabled');
  const result = evalMeal([first, other, blank]);
  assert.equal(result.meal.measurement, 1);
  assert.deepEqual(matchingNotices(result, { date, kind:'meal', mealId:'other' }, date, nowMinute), ['meal']);
  assert.deepEqual(matchingNotices(result, { date, kind:'meal', mealId:'known' }, date, nowMinute), []);
  assert.deepEqual(matchingNotices(result, { date, kind:'meal', mealId:'other' }, date, minute(date,'18:06')), []);
});

test('notice detection history is local, groups simultaneous rules and marks an opened guide', async () => {
  const store = memoryStore();
  const locks = serialLock();
  await saveRecoverySettings(() => enabled, store, locks);
  const evidence = (rule, key) => ({ rule, key, date, minute: nowMinute });
  await claimRecoveryNotices(() => [evidence('wake','w')], store, locks);
  await claimRecoveryNotices(() => [evidence('sleep','s')], store, locks);
  await markRecoveryOpened(['s'], store, locks);
  assert.deepEqual(readRecovery(store).events, [{
    date, minute:nowMinute, opened:true, items:[{ rule:'wake', key:'w' }, { rule:'sleep', key:'s' }],
  }]);
  assert.deepEqual(readRecovery(store).active, { date, guide:'sleep', source:'automatic' });
});

test('the daily chart uses the nearest recorded day without a variable and labels the projection separately', () => {
  const notice = { date, minute:minute(date, '15:00'), items:[{ rule:'study' }], opened:true };
  const previous = { date:yesterday, minute:minute(yesterday, '11:00'), items:[{ rule:'meal' }] };
  const records = {
    '2026-12-13': { totalMinutes:390 }, '2026-12-15': { totalMinutes:420 },
    [yesterday]: { totalMinutes:180 }, [date]: { totalMinutes:330 }, '2026-12-18': { totalMinutes:900 },
  };
  const [today, completed] = recoveryStudyDays([notice, previous], records, date, 70);
  assert.deepEqual([today.baselineDate, today.baseline, today.expected, today.actual, today.ongoing],
    ['2026-12-15', 420, 294, 330, true]);
  assert.deepEqual([completed.baselineDate, completed.actual, completed.ongoing], ['2026-12-15', 180, false]);
  assert.equal(today.opened, true);
  assert.equal(recoveryStudyDays([notice], records, date, 0)[0].expected, 0);
  assert.equal(recoveryStudyDays([notice], {}, date, 70)[0].actual, null);
  assert.equal(recoveryStudyDays([notice], { [date]: { totalMinutes:0 } }, date, 70)[0].actual, 0);
});

test('several triggers on one date create one chart day and old activity does not create a graph point', () => {
  const events = [
    { date, minute:nowMinute, items:[{ rule:'meal' }], opened:false },
    { date, minute:nowMinute - 180, items:[{ rule:'wake' }], opened:true },
    { date, minute:nowMinute - 180, items:[], manual:true, opened:true },
    { date:'2026-11-16', minute:minute('2026-11-16','09:00'), items:[{ rule:'study' }] },
  ];
  const results = recoveryStudyDays(events, { [yesterday]: { totalMinutes:300 } }, date, 70);
  assert.equal(results.length, 1);
  assert.equal(results[0].minute, nowMinute - 180);
  assert.deepEqual(results[0].rules, ['meal','wake']);
  assert.equal(results[0].manual, true);
  assert.equal(results[0].opened, true);
});

test('the timeline keeps all three requested normal and variable sequences in calendar order', () => {
  const dates = ['2026-12-14', '2026-12-15', yesterday, date];
  const records = Object.fromEntries(dates.map((key, index) => [key, { totalMinutes: 400 + index * 10 }]));
  for (const pair of [[1, 2], [1, 3], [2, 3]]) {
    const events = pair.map(index => ({ date:dates[index], minute:minute(dates[index], '10:00'), items:[{ rule:'wake' }] }));
    const days = recoveryStudyDays(events, records, date, 70, { wake:50 });
    const series = recoveryStudyTimeline(days, records, date, 4);
    assert.deepEqual(series.map(day => day.date), dates);
    assert.deepEqual(series.map(day => day.kind), dates.map((_, index) => pair.includes(index) ? 'variable' : 'normal'));
    assert.deepEqual(series.map(day => day.actual), [400, 410, 420, 430]);
    const forecast = pair[1] === 2 ? [null, 200, 100, 90] : pair[0] === 1
      ? [null, 200, 180, 90] : [null, null, 205, 103];
    assert.deepEqual(series.map(day => day.expected), forecast);
  }
});

test('the no-recovery projection continues through missing records and carries into shorter ranges', () => {
  const dates = ['2026-12-13', '2026-12-14', '2026-12-15', yesterday, date];
  const records = { [dates[0]]:{ totalMinutes:420 }, [dates[1]]:{ totalMinutes:330 },
    [yesterday]:{ totalMinutes:360 }, [date]:{ totalMinutes:410 } };
  const events = [
    { date:dates[1], minute:minute(dates[1], '09:00'), items:[{ rule:'wake' }], opened:false },
    { date:yesterday, minute:minute(yesterday, '09:00'), items:[{ rule:'meal' }], opened:true },
  ];
  const comparison = recoveryStudyDays(events, records, date, 70, { wake:80, meal:90 });
  const full = recoveryStudyTimeline(comparison, records, date, 5, 10);
  assert.deepEqual(full.map(day => day.expected), [null, 336, 302, 272, 245]);
  assert.equal(full[1].forecastBaselineDate, dates[0]);
  assert.equal(full[2].kind, 'missing');
  assert.equal(full[2].actual, null);
  assert.deepEqual(full.map(day => day.afterRecovery), [false, false, false, true, true]);
  assert.deepEqual(recoveryStudyTimeline(comparison, records, date, 2, 10), full.slice(-2));
});

test('two consecutive ordinary days at 90% reset the line, and the next variable starts a fresh projection', () => {
  const dates = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', yesterday, date];
  const records = Object.fromEntries(dates.map((day, index) => [day,
    { totalMinutes: [400, 240, 360, 359, 360, 370, 260][index] }]));
  const events = [1, 6].map(index => ({
    date: dates[index], minute: minute(dates[index], '10:00'), items: [{ rule:'wake' }], opened:true,
  }));
  const comparison = recoveryStudyDays(events, records, date, 80);
  const timeline = recoveryStudyTimeline(comparison, records, date, dates.length);
  assert.deepEqual(timeline.map(day => day.expected), [null, 320, 288, 259, 233, null, 296]);
  assert.deepEqual(timeline.filter(day => day.forecastReset).map(day => day.date), [yesterday]);
  assert.equal(timeline.at(-1).forecastBaselineDate, yesterday);
  assert.deepEqual(recoveryStudyTimeline(comparison, records, date, 2), timeline.slice(-2));
  const variableOnRecoveryDay = { date:yesterday, minute:minute(yesterday,'08:00'), items:[{ rule:'meal' }] };
  assert.equal(recoveryStudyTimeline(recoveryStudyDays([...events, variableOnRecoveryDay], records, date, 80),
    records, date, dates.length).some(day => day.forecastReset), false);
});

test('the two revised lecture guides replace legacy text once and keep other and later edits', async () => {
  const store = memoryStore();
  store.setItem(RECOVERY_KEY, JSON.stringify({ settings:{ edits:{
    unexpected:'예전 안내', delay:'이전 계획', body:'내 몸아픔 문구',
  } } }));
  assert.deepEqual(readRecovery(store).settings.edits, { body:'내 몸아픔 문구' });
  await saveRecoverySettings(previous => ({ ...previous, edits:{ ...previous.edits, delay:'다시 편집한 안내' } }), store, null);
  assert.deepEqual(readRecovery(store).settings.edits, { body:'내 몸아픔 문구', delay:'다시 편집한 안내' });
});

test('separate automatic and manual forecast percentages use the lowest in a combined day', async () => {
  const store = memoryStore();
  await saveRecoverySettings(previous => ({ ...previous, expectedByGuide:{ wake:80, body:0, delay:45, sleep:150 } }), store, null);
  const settings = readRecovery(store).settings;
  assert.deepEqual(settings.expectedByGuide, { wake:80, body:0, delay:45 });
  const day = { date, minute:nowMinute, items:[{ rule:'wake' }], manual:true, manualEntries:[{ guide:'delay', reason:'늦게 시작' }] };
  const [result] = recoveryStudyDays([day], { [yesterday]: { totalMinutes:400 } }, date, settings.expectedPercent, settings.expectedByGuide);
  assert.equal(result.expected, 180);
  assert.equal(result.percent, 45);
  assert.deepEqual(result.manualEntries, day.manualEntries);
});

test('custom menus survive reload, match detection and deduplicate equivalent input', async () => {
  const store = memoryStore();
  await addMealPreset('달걀, 현미밥', store, null);
  await addMealPreset('현미밥, 달걀', store, null);
  const mealPresets = readMealPresets(store);
  assert.equal(mealPresets.length, MEAL_PRESETS.length + 1);
  const meals = [{ id:'lunch', endTime:'17:55', menu:'현미밥, 달걀' }];
  const check = presets => evaluateRecovery({ date, nowMinute, settings:enabled, meals, mealPresets:presets }).meal.state;
  assert.equal(check(mealPresets), 'clear');
  await changeMealPresets(presets => presets.filter(preset => !preset.custom), store, null);
  assert.equal(check(readMealPresets(store)), 'matched');
});

test('manual recovery activates even with automatic detection off and ending it keeps its graph history', async () => {
  const store = memoryStore();
  const locks = serialLock();
  assert.equal(readRecovery(store).settings.enabled, true);
  await saveRecoverySettings(previous => ({ ...previous, enabled:false }), store, locks);
  const active = await startManualRecovery({ date, nowMinute }, 'body', store, locks);
  assert.deepEqual(active, { date, guide:'body', source:'manual' });
  assert.equal(readRecovery(store).settings.enabled, false);
  await startManualRecovery({ date, nowMinute:nowMinute+2 }, 'delay', store, locks);
  await startManualRecovery({ date, nowMinute:nowMinute+3, reason:'  낮잠이 길어짐  ' }, 'delay', store, locks);
  assert.equal(readRecovery(store).events.length, 1);
  assert.equal(readRecovery(store).active.guide, 'delay');
  assert.deepEqual(readRecovery(store).events[0].manualEntries, [
    { guide:'body', reason:'' }, { guide:'delay', reason:'낮잠이 길어짐' },
  ]);
  await stopRecovery(date, store, locks);
  assert.equal(readRecovery(store).active, null);
  assert.equal(readRecovery(store).events[0].manual, true);
});

test('fresh automatic detection activates without Web Locks and does not repeat a stopped alert', async () => {
  const store = memoryStore();
  const items = [{ rule:'wake', date, minute:nowMinute, key:'wake-one' }];
  assert.deepEqual(await claimRecoveryNotices(() => items, store, null), items);
  assert.equal(readRecovery(store).active.source, 'automatic');
  await stopRecovery(date, store, null);
  assert.deepEqual(await claimRecoveryNotices(() => items, store, null), []);
  assert.equal(readRecovery(store).active, null);
});

test('JSON 1.5 backup and Relay carry recovery observations without private reasons and keep old files compatible', async () => {
  const store = globalThis.localStorage = memoryStore();
  globalThis.window = { dispatchEvent() {} };
  storage.addCustomPomodoro(date, '17:55', 60, '16:55', '재무', 'review');
  storage.saveDailyLog(date, { bedTime:'03:00', wakeTime:'08:30' });
  const before = storage.getAllData();
  await saveRecoverySettings(() => ({ ...enabled, custom: [{ id:'local-demo', title:'비공개', action:'이 기기에 저장' }] }), store);
  await claimRecoveryNotices(() => [{ rule:'study', key:'local-only', date, minute:nowMinute }], store, serialLock());
  await startManualRecovery({ date, nowMinute, reason:'공유하지 않을 사유' }, 'delay', store, serialLock());
  const after = storage.getAllData();
  assert.equal(Object.hasOwn(before, 'recoverySupport'), false);
  assert.equal(after.pomodoro, before.pomodoro);
  assert.equal(after.version, '1.5');
  assert.equal(after.recoverySupport.model.resetBaselinePercent, 90);
  assert.equal(after.recoverySupport.model.resetAfterDays, 2);
  assert.deepEqual(after.recoverySupport.events[0].manualEntries, [{ guide:'delay' }]);
  assert.equal(after.recoverySupport.events[0].localTime, '18:00');
  assert.equal(after.recoverySupport.events[0].items[0].studyScope,'review-only');
  assert.equal(JSON.stringify(after).includes('공유하지 않을 사유'), false);
  const { meta, parts } = await encodeSnapshot(after);
  const received = await decodeSnapshot(meta, parts);
  const transferred = JSON.parse(new TextDecoder().decode(received.bytes));
  assert.deepEqual(transferred, after);
  assert.equal(storage.importData(transferred, { replace:true }), true);
  assert.equal(storage.importData(before, { replace:true }), true);
  assert.equal(readRecovery(store).settings.custom[0].title, '비공개');
  assert.equal(readRecovery(store).events[0].items[0].key, 'local-only');
  assert.equal(readRecovery(store).events[0].items[0].studyScope,'review-only');
  assert.equal(readRecovery(store).events[0].manualEntries[0].reason, '공유하지 않을 사유');
  assert.equal(storage.importData({ ...after, recoverySupport: { ...after.recoverySupport, events:[{ date:'잘못된 날짜' }] } },
    { replace:true }), false);
  assert.equal(readRecovery(store).events.length, 1);
  assert.ok(store.getItem(RECOVERY_KEY));
  store.clear();
  assert.equal(storage.importData(transferred, { replace:true }), true);
  assert.equal(readRecovery(store).events[0].manualEntries[0].guide, 'delay');
  assert.equal(readRecovery(store).events[0].manualEntries[0].reason, '');
  store.clear();
  assert.equal(readRecovery(store).settings.enabled, true);
  assert.equal(readRecovery(store).active, null);
  assert.deepEqual(readRecovery(store).settings.custom, []);
});

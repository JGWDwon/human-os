import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storage } from '../src/utils/storage.js';
import { DEFAULT_RECOVERY, compareRecoveryStudy, evaluateRecovery, latestStudyRun, matchingNotices, readSleepInterval,
  DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT } from '../src/utils/recovery.mjs';
import { RECOVERY_KEY, claimRecoveryNotices, markRecoveryOpened, readRecovery, saveRecoverySettings } from '../src/utils/recoveryStorage.mjs';
import { MEAL_PRESETS, mealSource } from '../src/utils/mealPresets.mjs';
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
});

test('before and after windows clip sessions, avoid overlaps and leave an unfinished window pending', () => {
  const t = minute(date, '15:00');
  const notice = { date, minute:t, items:[{ rule:'study' }], opened:true };
  const records = { [date]: { timestamps: [
    row('12:30','13:30',60), row('14:45','15:30',45), row('15:15','15:45',30,'행소'),
    row('16:50','17:20',30), row('17:45','18:15',30), row('15:55','16:00',25),
  ] } };
  assert.deepEqual(compareRecoveryStudy([notice], records, date, nowMinute),
    [{ ...notice, before:45, after:55 }]);
  assert.equal(compareRecoveryStudy([notice], records, date, minute(date,'16:59'))[0].after, null);
  assert.equal(compareRecoveryStudy([notice], {}, date, nowMinute)[0].after, 0);
  assert.deepEqual(compareRecoveryStudy([{ ...notice, minute:t - 31 * 1440 }], records, date, nowMinute), []);
});

test('learning backup and Relay retain JSON 1.5, exclude recovery and do not reset local settings on restore', async () => {
  const store = globalThis.localStorage = memoryStore();
  globalThis.window = { dispatchEvent() {} };
  storage.addCustomPomodoro(date, '17:55', 60, '16:55', '재무', 'review');
  storage.saveDailyLog(date, { bedTime:'03:00', wakeTime:'08:30' });
  const before = storage.getAllData();
  await saveRecoverySettings(() => ({ ...enabled, custom: [{ id:'local-demo', title:'비공개', action:'이 기기에 저장' }] }), store);
  await claimRecoveryNotices(() => [{ rule:'study', key:'local-only', date, minute:nowMinute }], store, serialLock());
  const after = storage.getAllData();
  assert.deepEqual(after, before);
  assert.equal(after.version, '1.5');
  const { meta, parts } = await encodeSnapshot(after);
  const received = await decodeSnapshot(meta, parts);
  const transferred = JSON.parse(new TextDecoder().decode(received.bytes));
  assert.deepEqual(transferred, after);
  assert.equal(storage.importData(transferred, { replace:true }), true);
  assert.equal(readRecovery(store).settings.custom[0].title, '비공개');
  assert.equal(readRecovery(store).events[0].items[0].key, 'local-only');
  assert.ok(store.getItem(RECOVERY_KEY));
  store.clear();
  assert.equal(readRecovery(store).settings.enabled, false);
  assert.deepEqual(readRecovery(store).settings.custom, []);
});

import { minute, sessionInterval, sleepInterval, unionMinutes } from './time-model.mjs';
import { mealSource } from './mealPresets.mjs';
import { recordedMinutes } from './recordCoverage.js';

export const RULES = ['wake', 'sleep', 'meal', 'study'];
export const REASON_GUIDES = ['unexpected', 'delay', 'unknown'];
export const RECOVERY_RECORD_EVENT = 'humanos-recovery-record-changed';
export const DAILY_LOG_EVENT = 'daily-logs-updated';
export const CURRENT_RECORD_WINDOW = 10;
export const RECOVERY_RESET_DAYS = 2;
export const RECOVERY_RESET_BASELINE_PERCENT = 90;

const DAY = 1440;
const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const ACTIVITY = ['lecture', 'review'];
const STATE = { unknown: 'unknown', disabled: 'disabled', matched: 'matched', clear: 'clear' };

export const DEFAULT_RECOVERY = {
  enabled: true, wake: true, sleep: true, meal: true, study: true, wakeLimit: '09:00', sleepMin: 420,
  studyMin: 180, gapMin: 120, expectedPercent: 70, expectedByGuide: {}, dailyDeclinePercent: 10,
  edits: {}, custom: [], hiddenGuides: [],
};

export function durationText(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && `${hours}시간`, (remainder || !hours) && `${remainder}분`].filter(Boolean).join(' ');
}

export function recoveryClock(now) {
  const date = new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return { date, nowMinute: minute(date, now.toTimeString().slice(0, 5)) };
}

function dateAt(value) {
  return new Date(value * 60000).toISOString().slice(0, 10);
}

export function readSleepInterval(date, log, nowMinute) {
  try {
    if (!CLOCK.test(log?.bedTime) || !CLOCK.test(log?.wakeTime)) return null;
    const interval = sleepInterval(date, log.bedTime, log.wakeTime, log.bedDateType);
    if ((log.wakeDate != null && log.wakeDate !== date) ||
        (log.bedDate != null && log.bedDate !== dateAt(interval.start)) ||
        interval.end > nowMinute) return null;
    return { ...interval, minutes: interval.end - interval.start, wakeTime: log.wakeTime };
  } catch {
    return null;
  }
}

function focusRecord(date, row, nowMinute) {
  if (row?.activityType && !ACTIVITY.includes(row.activityType)) return null;
  const dayStart = minute(date, '00:00');
  const declaredTime = typeof row === 'string' ? row : row?.time;
  const clock = typeof declaredTime === 'string' && declaredTime.startsWith(date + 'T')
    ? declaredTime.slice(11, 16) : '';
  const explicitEnd = row?.endTime || clock;
  const knownEnd = CLOCK.test(explicitEnd) ? minute(date, explicitEnd) : null;
  if (knownEnd !== null && knownEnd > nowMinute) return null;
  let interval;
  try {
    interval = sessionInterval(date, row?.startTime, explicitEnd, 'study');
  } catch {
    // An old row without usable times may contain study minutes at any point before its end.
    return { start: dayStart - (knownEnd === dayStart ? DAY : 0),
      end: knownEnd ?? Math.min(dayStart + DAY, nowMinute), activityType: row?.activityType, valid: false };
  }
  const { start, end } = interval;
  const identity = row.focusSegmentId || row.financeSession?.sessionId;
  const sourceId = typeof identity === 'string' && identity ? identity : '';
  const subject = typeof row.subject === 'string' ? row.subject.trim() : '';
  const key = JSON.stringify([date, start, end, subject, row.activityType, row.minutes]);
  // Segment saves round actual minutes down while displayed clock values truncate seconds.
  const validDuration = row.minutes === end - start ||
    (sourceId && row.minutes === end - start - 1);
  return { start, end, subject, activityType:row.activityType, valid: Boolean(subject && ACTIVITY.includes(row.activityType) &&
    Number.isInteger(row.minutes) && row.minutes > 0 && validDuration &&
    CLOCK.test(row.endTime) && (!clock || clock === row.endTime) &&
    (declaredTime == null || declaredTime.startsWith?.(date + 'T'))),
  minutes: row.minutes, sourceId, key, date };
}

function studyBlocks(records, today, nowMinute) {
  const rows = [];
  const identities = new Map();
  const exact = new Set();
  for (const [date, day] of Object.entries(records || {})) {
    if (date > today) continue;
    try { minute(date, '00:00'); } catch { continue; }
    for (const raw of Array.isArray(day?.timestamps) ? day.timestamps : []) {
      const row = focusRecord(date, raw, nowMinute);
      if (!row) continue;
      if (row.valid && row.sourceId) {
        const earlier = identities.get(row.sourceId);
        if (earlier?.key === row.key) continue;
        if (earlier) { earlier.valid = false; row.valid = false; }
        identities.set(row.sourceId, row);
      }
      if (row.valid && exact.has(row.key)) continue;
      if (row.valid) exact.add(row.key);
      rows.push(row);
    }
  }
  rows.sort((a, b) => a.start - b.start || a.end - b.end || (a.key || '').localeCompare(b.key || ''));
  const blocks = [];
  for (const row of rows) {
    const last = blocks.at(-1);
    if (last && row.start < last.end) {
      last.valid = last.valid && row.valid && last.subject === row.subject && last.activityType === row.activityType;
      last.end = Math.max(last.end, row.end);
      last.rows.push(row);
    } else {
      blocks.push({ ...row, rows: [row] });
    }
  }
  return blocks;
}

export function latestStudyRun(records, today, nowMinute, gapMin) {
  const blocks = studyBlocks(records, today, nowMinute);
  const latest = blocks.pop();
  const midnight = minute(today, '00:00');
  if (!latest || latest.end < midnight || (latest.end === midnight && !latest.rows.some(row => row.date === today))) return null;
  if (!latest.valid || latest.activityType !== 'review') return null;
  let start = latest.start;
  const rows = [...latest.rows];
  while (blocks.length) {
    const before = blocks.pop();
    if (start - before.end >= gapMin) break;
    if (before.activityType === 'lecture') break;
    if (!before.valid) return null;
    if (before.subject !== latest.subject) break;
    start = before.start;
    rows.unshift(...before.rows);
  }
  const first = rows[0];
  const end = latest.end;
  const minutes = unionMinutes(rows.map(row => ({ start: row.end - row.minutes, end: row.end })));
  return { subject: latest.subject, minutes, elapsed: end - start, end, start,
    id: first.sourceId || first.key, latest: latest.rows.filter(row => row.end === end) };
}

export function evaluateRecovery({ date, nowMinute, log, records, meals = [], mealPresets, settings }) {
  const configured = { wake: CLOCK.test(settings.wakeLimit), sleep: settings.sleepMin !== null, study: true };
  const sleep = readSleepInterval(date, log, nowMinute);
  const wake = CLOCK.test(log?.wakeTime) && (!log.wakeDate || log.wakeDate === date) &&
    minute(date, log.wakeTime) <= nowMinute ? log.wakeTime : null;
  const classifiers = {
    wake: { measurement: wake, threshold: settings.wakeLimit, over: true },
    sleep: { measurement: sleep?.minutes, threshold: settings.sleepMin, over: false },
  };
  const study = latestStudyRun(records, date, nowMinute, settings.gapMin);
  const result = {};
  for (const rule of ['wake', 'sleep']) {
    const { measurement, threshold, over } = classifiers[rule];
    let state = STATE.unknown;
    if (!settings.enabled || !settings[rule]) state = STATE.disabled;
    else if (configured[rule] && measurement != null) {
      state = (over ? measurement > threshold : measurement < threshold) ? STATE.matched : STATE.clear;
    }
    result[rule] = { state, measurement, threshold, configured: configured[rule],
      key: rule === 'wake' ? wake && JSON.stringify([rule, date, wake]) :
        sleep && JSON.stringify([rule, date, sleep.start, sleep.end]) };
  }
  const identifiedMeals = meals.filter(meal => meal?.id && CLOCK.test(meal.endTime) &&
    minute(date, meal.endTime) <= nowMinute && mealSource(meal.menu, mealPresets) !== 'unknown');
  const outside = identifiedMeals.filter(meal => mealSource(meal.menu, mealPresets) === 'outside').sort((a, b) =>
    b.endTime.localeCompare(a.endTime) || (b.timestamp || 0) - (a.timestamp || 0));
  const meal = outside[0];
  result.meal = {
    state: !settings.enabled || !settings.meal ? STATE.disabled :
      meal ? STATE.matched : identifiedMeals.length ? STATE.clear : STATE.unknown,
    measurement: outside.length || null, configured: true, outside,
    key: meal && JSON.stringify(['meal', date, meal.id]),
  };
  result.study = {
    state: !settings.enabled || !settings.study ? STATE.disabled :
      !study ? STATE.unknown : study.minutes >= settings.studyMin ? STATE.matched : STATE.clear,
    measurement: study?.minutes, subject: study?.subject, elapsed: study?.elapsed,
    threshold: settings.studyMin, configured: true, study,
    key: study && JSON.stringify(['study', study.id]),
  };
  return result;
}

export function matchingNotices(evaluation, event, date, nowMinute) {
  if (event.date !== date) return [];
  if (event.kind === 'sleep') return ['wake', 'sleep'].filter(rule => evaluation[rule].state === STATE.matched);
  const meal = evaluation.meal.outside[0];
  const freshMeal = evaluation.meal.state === STATE.matched && nowMinute - minute(date, meal.endTime) <= CURRENT_RECORD_WINDOW;
  if (event.kind === 'meal') return freshMeal && meal.id === event.mealId ? ['meal'] : [];
  const study = evaluation.study.study;
  const freshStudy = evaluation.study.state === STATE.matched && nowMinute - study.end <= CURRENT_RECORD_WINDOW;
  if (event.kind === 'today') return [
    ...['wake', 'sleep'].filter(rule => evaluation[rule].state === STATE.matched),
    ...(freshMeal ? ['meal'] : []), ...(freshStudy ? ['study'] : []),
  ];
  if (event.kind === 'study' && (!event.activityType || event.activityType === 'review') && freshStudy && CLOCK.test(event.endTime) &&
      study.latest.some(row => row.date === event.date && row.end === minute(event.date, event.endTime) &&
        row.subject === event.subject && row.minutes === event.minutes)) return ['study'];
  return [];
}

export function recoveryStudyDays(events, records, today, expectedPercent, expectedByGuide = {}) {
  const byDate = new Map();
  for (const event of events) {
    if (event.date > today) continue;
    const day = byDate.get(event.date) || { date: event.date, minute: event.minute, rules: [], manualEntries: [], opened: false, manual: false };
    day.minute = Math.min(day.minute, event.minute);
    day.rules = [...new Set([...day.rules, ...event.items.map(item => item.rule)])];
    day.opened ||= Boolean(event.opened);
    day.manual ||= event.manual === true;
    for (const entry of event.manualEntries || []) {
      day.manualEntries = [...day.manualEntries.filter(value => value.guide !== entry.guide), entry];
    }
    byDate.set(event.date, day);
  }
  const from = dateAt(minute(today, '00:00') - DAY * 29);
  const candidates = Object.keys(records).filter(date =>
    !byDate.has(date) && recordedMinutes(records, date, today).minutes > 0).sort().reverse();
  return [...byDate.values()].filter(day => day.date >= from)
    .sort((a, b) => b.date.localeCompare(a.date)).map(day => {
      const since = dateAt(minute(day.date, '00:00') - DAY * 30);
      const baselineDate = candidates.find(date => date < day.date && date >= since);
      const baseline = baselineDate ? recordedMinutes(records, baselineDate, today).minutes : null;
      const actual = recordedMinutes(records, day.date, today);
      const guides = [...day.rules, ...day.manualEntries.map(entry => entry.guide)];
      const ratios = guides.map(guide => Object.hasOwn(expectedByGuide, guide) ? expectedByGuide[guide] : expectedPercent);
      if (!ratios.length || (day.manual && !day.manualEntries.length)) ratios.push(expectedPercent);
      const percent = Math.min(...ratios);
      return {
        ...day, baselineDate, baseline, percent,
        expected: baseline === null ? null : Math.round(baseline * percent / 100),
        actual: actual.recorded ? actual.minutes : null,
        ongoing: day.date === today,
      };
    });
}

export function recoveryStudyTimeline(comparison, records, today, count, dailyDeclinePercent = DEFAULT_RECOVERY.dailyDeclinePercent) {
  const variables = new Map(comparison.map(day => [day.date, day]));
  const end = minute(today, '00:00');
  const visibleStart = end - (count - 1) * DAY;
  const chronological = [...comparison].sort((a, b) => a.date.localeCompare(b.date));
  const first = chronological.find(day => day.baseline !== null);
  const firstUse = chronological.find(day => day.opened || day.manual)?.date;
  const start = first ? Math.min(visibleStart, minute(first.date, '00:00')) : visibleStart;
  let forecast = null;
  let baseline = null;
  let recoveredDays = 0;
  const timeline = [];
  for (let time = start; time <= end; time += DAY) {
    const date = dateAt(time);
    const variable = variables.get(date);
    const entry = recordedMinutes(records, date, today);
    const forecastPercent = variable ? variable.percent : 100 - dailyDeclinePercent;
    const startingForecast = forecast === null && variable?.baseline != null;
    let forecastReset = false;
    if (startingForecast) {
      baseline = variable.baseline;
      recoveredDays = 0;
      forecast = baseline * forecastPercent / 100;
    } else if (forecast !== null) {
      const qualifies = !variable && entry.recorded &&
        entry.minutes * 100 >= baseline * RECOVERY_RESET_BASELINE_PERCENT;
      recoveredDays = qualifies ? recoveredDays + 1 : 0;
      forecastReset = recoveredDays === RECOVERY_RESET_DAYS;
      forecast = forecastReset ? null : forecast * forecastPercent / 100;
    }
    if (time < visibleStart) continue;
    timeline.push({
      ...variable, date, kind: variable ? 'variable' : entry.recorded ? 'normal' : 'missing',
      actual: entry.recorded ? entry.minutes : null, ongoing: date === today,
      expected: forecast === null ? null : Math.round(forecast),
      forecastPercent, forecastBaselineDate: startingForecast ? variable.baselineDate : null, forecastReset,
      afterRecovery: Boolean(firstUse && date >= firstUse),
    });
  }
  return timeline;
}

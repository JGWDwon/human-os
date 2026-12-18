import { RECOVERY_RESET_BASELINE_PERCENT, RECOVERY_RESET_DAYS, RULES, recoveryClock, recoveryStudyDays, recoveryStudyTimeline } from './recovery.mjs';
import { readPomodoroRecords } from './recordCoverage.js';
import { readRecovery, RECOVERY_KEY } from './recoveryStorage.mjs';
import { minute } from './time-model.mjs';

const MAX_EVENTS = 120;
const COMPARISON_DAYS = 30;
const GUIDE_ID = /^[a-z][a-z0-9-]{0,47}$/;
const MODELLING_NOTE = '회복지원은 날짜별 자동 감지·수동 시작 및 대응법 확인 기록입니다. 이벤트의 date와 localTime은 기기 현지 시각입니다. studyScope가 review-only인 감지만 복습·자습 전용 기준이며, 이 값이 없는 기존 연속공부 감지는 강의 수강을 포함했을 수 있습니다. actualMinutes는 pomodoro의 날짜별 총 공부시간입니다. estimatedWithoutRecoveryMinutes는 회복지원 미사용을 가정한 값이며 관측값이나 효과 추정치가 아닙니다. null은 해당 기록이나 예상선이 없다는 뜻입니다.';

function publicSettings(settings) {
  const { expectedPercent, expectedByGuide, dailyDeclinePercent } = settings;
  return { expectedPercent, expectedByGuide, dailyDeclinePercent };
}

export function recoveryBackup(store = localStorage, now = new Date()) {
  const { events, settings } = readRecovery(store);
  if (!events.length) return undefined;
  const { date } = recoveryClock(now);
  const records = readPomodoroRecords(store);
  const forecast = publicSettings(settings);
  const variableDays = recoveryStudyDays(events, records, date, forecast.expectedPercent, forecast.expectedByGuide);
  const timeline = recoveryStudyTimeline(variableDays, records, date, COMPARISON_DAYS, forecast.dailyDeclinePercent);
  return {
    schemaVersion: 1,
    model: { ...forecast, resetBaselinePercent: RECOVERY_RESET_BASELINE_PERCENT, resetAfterDays: RECOVERY_RESET_DAYS },
    events: events.map(event => ({
      date: event.date, minute: event.minute, localTime: new Date(event.minute * 60000).toISOString().slice(11, 16),
      opened: event.opened === true, manual: event.manual === true,
      items: event.items.map(({ key, rule, studyScope }) => ({ key, rule, ...(rule === 'study' && studyScope === 'review-only' ? {studyScope} : {}) })),
      manualEntries: (event.manualEntries || []).map(({ guide }) => ({ guide })),
    })),
    automaticRules: { wake: '기상 지연', sleep: '수면 구간 미달', meal: '등록 식단 외 식사', study: '같은 과목 연속 복습·자습' },
    dailyComparison: timeline.filter(day => day.actual != null || day.expected != null || day.kind === 'variable')
      .map(day => ({
        date: day.date, kind: day.kind, actualMinutes: day.actual,
        estimatedWithoutRecoveryMinutes: day.expected, afterRecoveryUse: day.afterRecovery,
        forecastReset: day.forecastReset, ongoing: day.ongoing,
      })),
    analysisNote: MODELLING_NOTE,
  };
}

function between(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function validEvent(event) {
  if (!event || !Number.isSafeInteger(event.minute) || typeof event.date !== 'string') return false;
  try {
    const start = minute(event.date, '00:00');
    if (event.minute < start || event.minute >= start + 1440) return false;
  } catch { return false; }
  return typeof event.opened === 'boolean' && typeof event.manual === 'boolean' &&
    Array.isArray(event.items) && (event.items.length > 0 || event.manual) &&
    event.items.every(item => RULES.includes(item?.rule) && typeof item.key === 'string' && item.key.length > 0 && item.key.length <= 1024 &&
      (item.studyScope === undefined || (item.rule === 'study' && item.studyScope === 'review-only'))) &&
    Array.isArray(event.manualEntries) && event.manualEntries.every(item => typeof item?.guide === 'string' && GUIDE_ID.test(item.guide));
}

export function validRecoveryBackup(payload) {
  const model = payload?.model;
  return payload?.schemaVersion === 1 && model &&
    between(model.expectedPercent, 0, 100) && between(model.dailyDeclinePercent, 1, 100) &&
    model.expectedByGuide && typeof model.expectedByGuide === 'object' && !Array.isArray(model.expectedByGuide) &&
    Object.entries(model.expectedByGuide).every(([guide, percent]) => GUIDE_ID.test(guide) && between(percent, 0, 100)) &&
    Array.isArray(payload.events) && payload.events.length <= MAX_EVENTS && payload.events.every(validEvent);
}

export function restoreRecoveryBackup(payload, replace, store = localStorage) {
  const current = readRecovery(store);
  const eventKey = event => `${event.date}:${event.minute}`;
  const saved = new Map(current.events.map(event => [eventKey(event), event]));
  const restored = replace ? new Map() : new Map(saved);
  for (const event of payload.events) {
    const localEvent = saved.get(eventKey(event));
    const localReasons = new Map((localEvent?.manualEntries || []).map(({ guide, reason }) => [guide, reason]));
    const previous = restored.get(eventKey(event));
    const items = new Map((previous?.items || []).map(item => [item.key, item]));
    for (const { key, rule, studyScope } of event.items) items.set(key, { ...items.get(key), key, rule, ...(studyScope === 'review-only' ? {studyScope} : {}) });
    const manualEntries = new Map((previous?.manualEntries || []).map(entry => [entry.guide, entry]));
    for (const { guide } of event.manualEntries) manualEntries.set(guide, { guide, reason: localReasons.get(guide) || '' });
    restored.set(eventKey(event), {
      date: event.date, minute: event.minute, opened: event.opened || previous?.opened === true,
      manual: event.manual || previous?.manual === true,
      items: [...items.values()], manualEntries: [...manualEntries.values()],
    });
  }
  const events = [...restored.values()].sort((a, b) => a.minute - b.minute).slice(-MAX_EVENTS);
  const seen = [...new Set([...current.seen, ...events.flatMap(event => event.items.map(item => item.key))])].slice(-MAX_EVENTS);
  store.setItem(RECOVERY_KEY, JSON.stringify({
    ...current, events, seen, settings: { ...current.settings, ...publicSettings(payload.model) },
  }));
}

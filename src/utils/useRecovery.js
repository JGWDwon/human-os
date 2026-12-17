import { useCallback, useEffect, useRef, useState } from 'react';
import { storage } from './storage.js';
import { readPomodoroRecords } from './recordCoverage.js';
import { DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT, evaluateRecovery, matchingNotices, recoveryClock, recoveryStudyDays, recoveryStudyTimeline } from './recovery.mjs';
import { RECOVERY_KEY, RECOVERY_SETTINGS_EVENT, claimRecoveryNotices, markRecoveryOpened, readRecovery,
  saveRecoverySettings, startManualRecovery, stopRecovery } from './recoveryStorage.mjs';
import { notifyRecovery } from './recoveryNotifications';
import { MEAL_PRESETS_EVENT, MEAL_PRESETS_KEY, readMealPresets } from './mealPresets.mjs';

const RECORD_KEYS = [RECOVERY_KEY, MEAL_PRESETS_KEY, 'human_os_daily_logs_v1', 'human_os_pomodoro_v1', 'human_os_meals_v1'];

function evaluateAt(time, settings, records) {
  const meals = storage.getMealsByDate(time.date);
  return evaluateRecovery({
    ...time, settings, meals: Array.isArray(meals) ? meals : [],
    mealPresets: readMealPresets(),
    log: storage.getDailyLogByDate(time.date), records,
  });
}

function readSnapshot(includeComparison = false) {
  const { settings, events, active } = readRecovery();
  const time = recoveryClock(new Date());
  const records = ((settings.enabled && settings.study) || includeComparison)
    ? readPomodoroRecords(localStorage) : {};
  const comparison = includeComparison ? recoveryStudyDays(events, records, time.date, settings.expectedPercent, settings.expectedByGuide) : [];
  return { ...time, settings, evaluation: evaluateAt(time, settings, records),
    active: active?.date === time.date ? active : null,
    timeline: includeComparison ? recoveryStudyTimeline(comparison, records, time.date, 14, settings.dailyDeclinePercent) : [] };
}

export default function useRecovery(open) {
  const includeComparison = useRef(open);
  const mounted = useRef(false);
  const [snapshot, setSnapshot] = useState(() => readSnapshot(open));
  const [claims, setClaims] = useState([]);
  const [deferred, setDeferred] = useState([]);

  const refresh = useCallback(() => setSnapshot(readSnapshot(includeComparison.current)), []);

  useEffect(() => {
    includeComparison.current = open;
    refresh();
    if (!open) return undefined;
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, [open, refresh]);

  useEffect(() => {
    mounted.current = true;
    let midnight;
    const update = ({ detail } = {}) => {
      refresh();
      if (!detail?.kind || !readRecovery().settings.enabled) return;
      claimRecoveryNotices(current => {
        const time = recoveryClock(new Date());
        const { date, nowMinute } = time;
        const reviewingToday = detail.kind === 'today';
        const records = current.study && (reviewingToday || detail.kind === 'study') ? readPomodoroRecords(localStorage) : {};
        const evaluation = evaluateAt(time, current, records);
        const rules = matchingNotices(evaluation, reviewingToday ? { ...detail, date } : detail, date, nowMinute);
        return rules
          .map(rule => ({ rule, key: evaluation[rule].key, date, minute: nowMinute }));
      }).then(fresh => {
        if (mounted.current && fresh.length) {
          refresh();
          setClaims(previous => [...previous.filter(item => !fresh.some(next => next.rule === item.rule)), ...fresh]);
          void notifyRecovery();
        }
      }).catch(() => { /* The sidebar still shows the current conditions if claiming a notice fails. */ });
    };
    const onStorage = event => {
      if (event.key === null || RECORD_KEYS.includes(event.key)) refresh();
    };
    const events = [DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT, 'meals-updated', MEAL_PRESETS_EVENT, RECOVERY_SETTINGS_EVENT];
    events.forEach(event => window.addEventListener(event, update));
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    const scheduleDateRefresh = () => {
      const next = new Date();
      next.setHours(24, 0, 0, 20);
      midnight = setTimeout(() => { refresh(); scheduleDateRefresh(); }, +next - Date.now());
    };
    scheduleDateRefresh();
    update({ detail: { kind: 'today' } });
    return () => {
      mounted.current = false;
      clearTimeout(midnight);
      events.forEach(event => window.removeEventListener(event, update));
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const confirmedRules = items => items.filter(({ rule, key, date }) => {
    const condition = snapshot.evaluation[rule];
    return date === snapshot.date && condition.key === key && condition.state === 'matched';
  }).map(item => item.rule);
  const noticeRules = confirmedRules(claims);
  const deferredRules = confirmedRules(deferred);
  const dismiss = () => setClaims([]);
  const defer = () => {
    setDeferred(previous => [...previous.filter(item => !noticeRules.includes(item.rule)),
      ...claims.filter(item => noticeRules.includes(item.rule))]);
    dismiss();
  };
  const clearDeferred = () => setDeferred([]);
  const recordOpened = async rules => {
    const keys = rules.map(rule => snapshot.evaluation[rule]?.key).filter(Boolean);
    try { await markRecoveryOpened(keys); window.dispatchEvent(new Event(RECOVERY_SETTINGS_EVENT)); }
    catch { /* The guide still opens. */ }
  };
  const changeSettings = async update => {
    const result = await saveRecoverySettings(update);
    if (!result.enabled) { dismiss(); clearDeferred(); }
    window.dispatchEvent(new CustomEvent(RECOVERY_SETTINGS_EVENT, { detail: { kind: 'today' } }));
    return result;
  };
  const beginManual = async (guide, reason) => {
    await startManualRecovery({ ...recoveryClock(new Date()), reason }, guide);
    window.dispatchEvent(new Event(RECOVERY_SETTINGS_EVENT));
  };
  const end = async () => {
    await stopRecovery(recoveryClock(new Date()).date);
    dismiss();
    clearDeferred();
    window.dispatchEvent(new Event(RECOVERY_SETTINGS_EVENT));
  };

  return { ...snapshot, noticeRules, deferredRules, dismiss, defer, clearDeferred, changeSettings, recordOpened, beginManual, end };
}

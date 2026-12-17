import { useCallback, useEffect, useState } from 'react';
import { storage } from './storage.js';
import { readPomodoroRecords } from './recordCoverage.js';
import { DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT, evaluateRecovery, matchingNotices, recoveryClock } from './recovery.mjs';
import { RECOVERY_KEY, RECOVERY_SETTINGS_EVENT, claimRecoveryNotices, readRecovery, saveRecoverySettings } from './recoveryStorage.mjs';

const RECORD_KEYS = [RECOVERY_KEY, 'human_os_daily_logs_v1', 'human_os_pomodoro_v1', 'human_os_meals_v1'];

function readSnapshot(settings = readRecovery().settings) {
  const time = recoveryClock(new Date());
  const meals = storage.getMealsByDate(time.date);
  const evaluation = evaluateRecovery({
    ...time, settings,
    log: storage.getDailyLogByDate(time.date),
    records: settings.enabled && settings.study ? readPomodoroRecords(localStorage) : {},
  });
  return { ...time, settings, evaluation, meals: Array.isArray(meals) ? meals.length : 0 };
}

export default function useRecovery(open) {
  const [snapshot, setSnapshot] = useState(readSnapshot);
  const [claims, setClaims] = useState([]);
  const [deferred, setDeferred] = useState([]);

  const refresh = useCallback(() => setSnapshot(readSnapshot()), []);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  useEffect(() => {
    let alive = true;
    let midnight;
    const update = ({ detail } = {}) => {
      const settings = readRecovery().settings;
      if (settings.enabled || !detail?.kind) refresh();
      if (!settings.enabled || !detail?.kind) return;
      claimRecoveryNotices(current => {
        const { evaluation, date, nowMinute } = readSnapshot(current);
        return matchingNotices(evaluation, detail, date, nowMinute)
          .map(rule => ({ rule, key: evaluation[rule].key, date }));
      }).then(fresh => {
        if (alive && fresh.length) {
          refresh();
          setClaims(previous => [...previous.filter(item => !fresh.some(next => next.rule === item.rule)), ...fresh]);
        }
      }).catch(() => { /* The sidebar still shows the current conditions if claiming a notice fails. */ });
    };
    const onStorage = event => {
      if (event.key === null || RECORD_KEYS.includes(event.key)) refresh();
    };
    const events = [DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT, 'meals-updated', RECOVERY_SETTINGS_EVENT];
    events.forEach(event => window.addEventListener(event, update));
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    const scheduleDateRefresh = () => {
      const next = new Date();
      next.setHours(24, 0, 0, 20);
      midnight = setTimeout(() => { refresh(); scheduleDateRefresh(); }, +next - Date.now());
    };
    scheduleDateRefresh();
    return () => {
      alive = false;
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
  const changeSettings = async update => {
    const result = await saveRecoverySettings(update);
    if (!result.enabled) { dismiss(); clearDeferred(); }
    window.dispatchEvent(new Event(RECOVERY_SETTINGS_EVENT));
    return result;
  };

  return { ...snapshot, noticeRules, deferredRules, dismiss, defer, clearDeferred, changeSettings };
}

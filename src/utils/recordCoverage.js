// Read-only presentation helpers; no stored data or schema changes.
export function recordedMinutes(data, date, today) {
  if (date > today) return { minutes: 0, label: '미도래', recorded: false };
  const day = Object.hasOwn(data ?? {}, date) ? data[date] : undefined;
  const raw = day?.totalMinutes;
  const recorded = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0;
  const label = recorded ? null : raw == null ? '미기록' : '값 확인';
  return { minutes: recorded ? raw : 0, label, recorded };
}
export function readPomodoroRecords(store) {
  try {
    const data = JSON.parse(store.getItem('human_os_pomodoro_v1') || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

// Separate recorded sources; never add the session ledger to timer totals.
export function summarizeSources(records, dates, today, getSessions, isVacation) {
  const result = { recordedDays: 0, elapsedDays: 0, timerMinutes: 0, first: null, last: null, explicitDetailMinutes: 0, explicitDetailCount: 0, fallbackCount: 0, invalidDetailCount: 0, focusMinutes: 0, focusCount: 0, invalidFocusCount: 0, vacationDays: 0 };
  for (const date of dates) {
    if (date > today) continue;
    result.elapsedDays++;
    const r = recordedMinutes(records, date, today);
    if (r.recorded) { result.recordedDays++; result.timerMinutes += r.minutes; result.first ??= date; result.last = date; }
    if (isVacation(date)) result.vacationDays++;
    const timestamps = records[date]?.timestamps;
    for (const ts of Array.isArray(timestamps) ? timestamps : []) {
      const raw = ts && typeof ts === 'object' ? ts.minutes : undefined;
      const numeric = (typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '')) ? Number(raw) : NaN;
      if (Number.isFinite(numeric) && numeric >= 0) { result.explicitDetailMinutes += numeric; result.explicitDetailCount++; }
      else if (raw != null && raw !== '') result.invalidDetailCount++;
      if (!raw) result.fallbackCount++; // matches existing dashboard's 25-minute fallback, including numeric zero
    }
    const sessions = getSessions(date);
    for (const session of Array.isArray(sessions) ? sessions : []) {
      if (session?.type !== 'focus') continue;
      const n = session.durationMins;
      if (typeof n === 'number' && Number.isFinite(n) && n >= 0) { result.focusMinutes += n; result.focusCount++; }
      else result.invalidFocusCount++;
    }
  }
  return result;
}

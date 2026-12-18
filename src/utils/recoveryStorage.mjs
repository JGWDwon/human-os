import { DEFAULT_RECOVERY, REASON_GUIDES, RULES } from './recovery.mjs';
import { minute } from './time-model.mjs';

export const RECOVERY_KEY = 'human_os_recovery_v1';
export const RECOVERY_SETTINGS_EVENT = 'humanos-recovery-settings-changed';
const LOCK = 'humanos-recovery-local';
const LECTURE_GUIDE_COPY_VERSION = 1;

function boundedInteger(value, min, max, fallback) {
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

const clip = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';

function isDate(date) {
  try { minute(date, '00:00'); return true; } catch { return false; }
}

function exclusive(locks, write) {
  return locks ? locks.request(LOCK, write) : Promise.resolve().then(write);
}

export function normalizeSettings(raw) {
  const source = raw || {};
  const flags = Object.fromEntries(RULES.map(rule => [rule,
    typeof source[rule] === 'boolean' ? source[rule] : DEFAULT_RECOVERY[rule]]));
  const edits = Object.fromEntries(Object.entries(source.edits || {})
    .filter(([key]) => /^[a-z-]{1,30}$/.test(key))
    .map(([key, value]) => [key, clip(value, 180)]).filter(([, value]) => value));
  if (source.lectureGuideCopyVersion !== LECTURE_GUIDE_COPY_VERSION) {
    delete edits.unexpected;
    delete edits.delay;
  }
  const custom = (Array.isArray(source.custom) ? source.custom : []).slice(0, 8)
    .filter(row => /^local-[a-z0-9-]{1,42}$/.test(row?.id))
    .map(row => ({ id: row.id, title: clip(row.title, 36), action: clip(row.action, 180) }))
    .filter(row => row.title && row.action);
  const expectedByGuide = Object.fromEntries(Object.entries(source.expectedByGuide || {})
    .filter(([id, value]) => /^(?!environment$)[a-z][a-z0-9-]{0,47}$/.test(id) &&
      boundedInteger(value, 0, 100, null) !== null));
  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : DEFAULT_RECOVERY.enabled, ...flags,
    wakeLimit: Object.hasOwn(source, 'wakeLimit') ? (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(source.wakeLimit) ? source.wakeLimit : '') : DEFAULT_RECOVERY.wakeLimit,
    sleepMin: Object.hasOwn(source, 'sleepMin') ? boundedInteger(source.sleepMin, 1, 1439, null) : DEFAULT_RECOVERY.sleepMin,
    studyMin: boundedInteger(source.studyMin, 1, 720, DEFAULT_RECOVERY.studyMin),
    gapMin: boundedInteger(source.gapMin, 1, 720, DEFAULT_RECOVERY.gapMin),
    expectedPercent: boundedInteger(source.expectedPercent, 0, 100, DEFAULT_RECOVERY.expectedPercent),
    dailyDeclinePercent: boundedInteger(source.dailyDeclinePercent, 1, 100, DEFAULT_RECOVERY.dailyDeclinePercent),
    lectureGuideCopyVersion: LECTURE_GUIDE_COPY_VERSION,
    expectedByGuide, edits, custom, hiddenGuides: [...new Set(Array.isArray(source.hiddenGuides) ? source.hiddenGuides
      .filter(key => /^[a-z-]{1,30}$/.test(key)).slice(0, 20) : [])],
  };
}

export function readRecovery(store = localStorage) {
  let raw;
  try { raw = JSON.parse(store.getItem(RECOVERY_KEY) || '{}'); } catch { raw = {}; }
  const seen = (Array.isArray(raw?.seen) ? raw.seen : []).filter(key => typeof key === 'string').slice(-120);
  const events = (Array.isArray(raw?.events) ? raw.events : []).filter(event =>
    Number.isSafeInteger(event?.minute) && isDate(event.date) &&
    Array.isArray(event.items) && (event.items.length || event.manual === true) && event.items.every(item =>
      RULES.includes(item?.rule) && typeof item.key === 'string')).slice(-120).map(event => {
    if (!Array.isArray(event.manualEntries)) return event;
    const manualEntries = event.manualEntries.filter(entry => typeof entry?.guide === 'string')
      .map(({ guide, reason }) => ({ guide: clip(guide, 48), reason: REASON_GUIDES.includes(guide) ? clip(reason, 160) : '' }));
    return { ...event, manualEntries };
  });
  const saved = raw?.active;
  const active = isDate(saved?.date) && ['automatic', 'manual'].includes(saved.source) &&
    typeof saved.guide === 'string' ? saved : null;
  return { settings: normalizeSettings(raw?.settings), seen, events, active };
}

export function saveRecoverySettings(update, store = localStorage, locks = globalThis.navigator?.locks) {
  const write = () => {
    const previous = readRecovery(store);
    const settings = normalizeSettings(update(previous.settings));
    store.setItem(RECOVERY_KEY, JSON.stringify({ ...previous, settings }));
    return settings;
  };
  return exclusive(locks, write);
}

export async function claimRecoveryNotices(evaluate, store = localStorage, locks = globalThis.navigator?.locks) {
  return exclusive(locks, () => {
    const current = readRecovery(store);
    if (!current.settings.enabled) return [];
    const known = new Set(current.seen);
    const fresh = evaluate(current.settings).filter(item => {
      if (!item.key || known.has(item.key)) return false;
      known.add(item.key);
      return true;
    });
    if (fresh.length) {
      const events = [...current.events];
      const latest = events.at(-1);
      const [{ date, minute }] = fresh;
      let active = current.active;
      if (Number.isSafeInteger(minute) && isDate(date)) {
        const items = fresh.map(({ key, rule }) => ({ key, rule, ...(rule === 'study' ? {studyScope:'review-only'} : {}) }));
        if (latest?.minute === minute && latest.date === date) {
          events[events.length - 1] = { ...latest, items: [...latest.items, ...items] };
        } else {
          events.push({ date, minute, items, opened: false });
        }
        active = { date, guide: fresh[0].rule, source: 'automatic' };
      }
      store.setItem(RECOVERY_KEY, JSON.stringify({ ...current, active, seen: [...known].slice(-120), events: events.slice(-120) }));
    }
    return fresh;
  });
}

export function startManualRecovery({ date, nowMinute, reason }, guide, store = localStorage, locks = globalThis.navigator?.locks) {
  return exclusive(locks, () => {
    const current = readRecovery(store);
    const active = { date, guide, source: 'manual' };
    const events = [...current.events];
    const entry = { guide, reason: REASON_GUIDES.includes(guide) ? clip(reason, 160) : '' };
    const manualIndex = events.findIndex(event => event.date === date && event.manual);
    if (manualIndex >= 0) {
      const previous = events[manualIndex];
      const manualEntries = [...(previous.manualEntries || []).filter(item => item.guide !== guide), entry];
      events[manualIndex] = { ...previous, manualEntries };
    } else {
      const last = events.at(-1);
      if (last?.date === date && last.minute === nowMinute) {
        events[events.length - 1] = { ...last, manual: true, manualEntries: [entry], opened: true };
      } else {
        events.push({ date, minute: nowMinute, items: [], manual: true, manualEntries: [entry], opened: true });
      }
    }
    store.setItem(RECOVERY_KEY, JSON.stringify({ ...current, active, events: events.slice(-120) }));
    return active;
  });
}

export function stopRecovery(date, store = localStorage, locks = globalThis.navigator?.locks) {
  return exclusive(locks, () => {
    const current = readRecovery(store);
    if (current.active?.date === date) store.setItem(RECOVERY_KEY, JSON.stringify({ ...current, active: null }));
  });
}

export function markRecoveryOpened(keys, store = localStorage, locks = globalThis.navigator?.locks) {
  const write = () => {
    const current = readRecovery(store);
    if (!current.events.some(event => !event.opened && event.items.some(item => keys.includes(item.key)))) return;
    const events = current.events.map(event => event.items.some(item => keys.includes(item.key))
      ? { ...event, opened: true } : event);
    store.setItem(RECOVERY_KEY, JSON.stringify({ ...current, events }));
  };
  return exclusive(locks, write);
}

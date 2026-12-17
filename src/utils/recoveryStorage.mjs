import { DEFAULT_RECOVERY, RULES } from './recovery.mjs';

export const RECOVERY_KEY = 'human_os_recovery_v1';
export const RECOVERY_SETTINGS_EVENT = 'humanos-recovery-settings-changed';
const LOCK = 'humanos-recovery-local';

function boundedInteger(value, min, max, fallback) {
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

const clip = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';

export function normalizeSettings(raw) {
  const source = raw || {};
  const flags = Object.fromEntries(RULES.map(rule => [rule,
    typeof source[rule] === 'boolean' ? source[rule] : DEFAULT_RECOVERY[rule]]));
  const edits = Object.fromEntries(Object.entries(source.edits || {})
    .filter(([key]) => /^[a-z-]{1,30}$/.test(key))
    .map(([key, value]) => [key, clip(value, 180)]).filter(([, value]) => value));
  const custom = (Array.isArray(source.custom) ? source.custom : []).slice(0, 8)
    .filter(row => /^local-[a-z0-9-]{1,42}$/.test(row?.id))
    .map(row => ({ id: row.id, title: clip(row.title, 36), action: clip(row.action, 180) }))
    .filter(row => row.title && row.action);
  return {
    enabled: source.enabled === true, ...flags,
    wakeLimit: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(source.wakeLimit) ? source.wakeLimit : '',
    sleepMin: boundedInteger(source.sleepMin, 1, 1439, null),
    studyMin: boundedInteger(source.studyMin, 1, 720, DEFAULT_RECOVERY.studyMin),
    gapMin: boundedInteger(source.gapMin, 1, 720, DEFAULT_RECOVERY.gapMin),
    edits, custom, hiddenGuides: [...new Set(Array.isArray(source.hiddenGuides) ? source.hiddenGuides
      .filter(key => /^[a-z-]{1,30}$/.test(key)).slice(0, 20) : [])],
  };
}

export function readRecovery(store = localStorage) {
  let raw;
  try { raw = JSON.parse(store.getItem(RECOVERY_KEY) || '{}'); } catch { raw = {}; }
  const seen = (Array.isArray(raw?.seen) ? raw.seen : []).filter(key => typeof key === 'string').slice(-120);
  return { settings: normalizeSettings(raw?.settings), seen };
}

export function saveRecoverySettings(update, store = localStorage, locks = globalThis.navigator?.locks) {
  const write = () => {
    const previous = readRecovery(store);
    const settings = normalizeSettings(update(previous.settings));
    store.setItem(RECOVERY_KEY, JSON.stringify({ ...previous, settings }));
    return settings;
  };
  return locks ? locks.request(LOCK, write) : Promise.resolve().then(write);
}

export async function claimRecoveryNotices(evaluate, store = localStorage, locks = globalThis.navigator?.locks) {
  // Only offer an inline notice when its claim can be serialized across tabs.
  if (!locks) return [];
  return locks.request(LOCK, () => {
    const current = readRecovery(store);
    if (!current.settings.enabled) return [];
    const known = new Set(current.seen);
    const fresh = evaluate(current.settings).filter(item => {
      if (!item.key || known.has(item.key)) return false;
      known.add(item.key);
      return true;
    });
    if (fresh.length) store.setItem(RECOVERY_KEY, JSON.stringify({ ...current, seen: [...known].slice(-120) }));
    return fresh;
  });
}

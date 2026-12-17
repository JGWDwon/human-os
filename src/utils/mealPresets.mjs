export const MEAL_PRESETS = [
  { label: '🐔 닭가슴살,계란찜,아몬드', value: '닭가슴살,계란찜,아몬드' },
  { label: '🍝 닭가슴살,알리오올리오', value: '닭가슴살,알리오올리오' },
];
export const MEAL_PRESETS_KEY = 'human_os_custom_meal_presets_v1';
export const MEAL_PRESETS_EVENT = 'humanos-meal-presets-changed';

function menuKey(menu) {
  return typeof menu === 'string' ? menu.normalize('NFKC').toLowerCase()
    .replace(/\s/g, '').split(',').filter(Boolean).sort().join(',') : '';
}

export function mealSource(menu, presets = MEAL_PRESETS) {
  const key = menuKey(menu);
  return !key ? 'unknown' : presets.some(preset => menuKey(preset.value) === key) ? 'registered' : 'outside';
}

export function readMealPresets(store = localStorage) {
  let saved;
  try { saved = JSON.parse(store.getItem(MEAL_PRESETS_KEY) || '[]'); } catch { saved = []; }
  const presets = [...MEAL_PRESETS];
  for (const value of Array.isArray(saved) ? saved : []) {
    if (mealSource(value, presets) === 'outside') presets.push({ label: value, value, custom: true });
  }
  return presets;
}

export function changeMealPresets(update, store = localStorage, locks = globalThis.navigator?.locks) {
  const write = () => {
    const presets = readMealPresets(store);
    const next = update(presets);
    store.setItem(MEAL_PRESETS_KEY, JSON.stringify(next.filter(preset => preset.custom).map(preset => preset.value)));
    return next;
  };
  return locks ? locks.request('humanos-meal-presets', write) : Promise.resolve().then(write);
}

export function addMealPreset(value, store, locks) {
  const menu = value.trim().slice(0, 80);
  return changeMealPresets(presets => {
    if (mealSource(menu, presets) !== 'outside') return presets;
    return [...presets, { label: menu, value: menu, custom: true }];
  }, store, locks);
}

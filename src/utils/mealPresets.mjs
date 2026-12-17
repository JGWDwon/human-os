export const MEAL_PRESETS = [
  { label: '🐔 닭가슴살,계란찜,아몬드', value: '닭가슴살,계란찜,아몬드' },
  { label: '🍝 닭가슴살,알리오올리오', value: '닭가슴살,알리오올리오' },
];

function menuKey(menu) {
  return typeof menu === 'string' ? menu.normalize('NFKC').toLowerCase()
    .replace(/\s/g, '').split(',').filter(Boolean).sort().join(',') : '';
}

const registered = new Set(MEAL_PRESETS.map(preset => menuKey(preset.value)));

export function mealSource(menu) {
  const key = menuKey(menu);
  return !key ? 'unknown' : registered.has(key) ? 'registered' : 'outside';
}

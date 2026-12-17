import { useEffect, useState } from 'react';
import { addMealPreset, changeMealPresets, mealSource, MEAL_PRESETS_EVENT, MEAL_PRESETS_KEY, readMealPresets } from '../utils/mealPresets.mjs';

export default function MealPresetPicker({ value, onSelect }) {
  const [presets, setPresets] = useState(() => readMealPresets());
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const sync = event => { if (event.type !== 'storage' || event.key === null || event.key === MEAL_PRESETS_KEY) setPresets(readMealPresets()); };
    window.addEventListener('storage', sync);
    window.addEventListener(MEAL_PRESETS_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(MEAL_PRESETS_EVENT, sync);
    };
  }, []);

  const add = async event => {
    event.preventDefault();
    const name = draft.trim();
    if (!name || mealSource(name, readMealPresets()) !== 'outside') {
      setStatus('이미 등록된 메뉴이거나 이름이 비어 있어요.');
      return;
    }
    try {
      await addMealPreset(name);
      window.dispatchEvent(new Event(MEAL_PRESETS_EVENT));
      onSelect(name);
      setDraft('');
      setStatus('빠른 선택 메뉴에 추가했어요.');
    } catch { setStatus('메뉴를 저장하지 못했어요. 다시 시도해 주세요.'); }
  };

  const remove = async name => {
    try {
      await changeMealPresets(current => current.filter(preset => !preset.custom || preset.value !== name));
      window.dispatchEvent(new Event(MEAL_PRESETS_EVENT));
      setStatus('빠른 선택에서 뺐어요. 기존 식사 기록은 그대로예요.');
    } catch { setStatus('메뉴를 수정하지 못했어요. 다시 시도해 주세요.'); }
  };

  return (
    <>
      <div className="recovery-choices meal-quick-picks">
        {presets.map(preset => <button key={preset.value} type="button" className="btn btn-secondary"
          aria-pressed={value === preset.value} onClick={() => onSelect(value === preset.value ? '' : preset.value)}>
          {preset.label}
        </button>)}
      </div>
      <details className="recovery-details meal-preset-editor">
        <summary>식단 메뉴 관리</summary>
        <form className="recovery-form" onSubmit={add}>
          <label>새 식단 메뉴<input value={draft} maxLength={80} required onChange={event => setDraft(event.target.value)} /></label>
          <button type="submit" className="btn btn-secondary">식단 메뉴 추가</button>
        </form>
        {presets.filter(preset => preset.custom).map(preset => <div className="meal-preset-row" key={preset.value}>
          <span>{preset.label}</span><button type="button" className="recovery-text-button"
            aria-label={`${preset.label} 식단 메뉴 삭제`} onClick={() => remove(preset.value)}>삭제</button>
        </div>)}
        {status && <small role="status">{status}</small>}
      </details>
    </>
  );
}

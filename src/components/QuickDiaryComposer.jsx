import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { diaryParts } from '../utils/diary-model.mjs';
import { DAILY_LOG_EVENT } from '../utils/recovery.mjs';
import { storage } from '../utils/storage';

export default function QuickDiaryComposer({ date, refreshTrigger }) {
  const [text,setText] = useState('');
  const [count,setCount] = useState(() => diaryParts(storage.getDailyLogByDate(date)).entries.length);
  const [savedTime,setSavedTime] = useState('');
  const [error,setError] = useState('');
  const savedTimer = useRef(null);

  useEffect(() => {
    const refresh = () => setCount(diaryParts(storage.getDailyLogByDate(date)).entries.length);
    refresh();
    window.addEventListener(DAILY_LOG_EVENT,refresh);
    window.addEventListener('storage',refresh);
    window.addEventListener('focus',refresh);
    return () => {
      window.removeEventListener(DAILY_LOG_EVENT,refresh);
      window.removeEventListener('storage',refresh);
      window.removeEventListener('focus',refresh);
    };
  },[date,refreshTrigger]);
  useEffect(() => () => clearTimeout(savedTimer.current),[]);

  function save(event) {
    event.preventDefault();
    try {
      const saved = storage.addQuickDiaryEntry(date,text);
      if (!saved) return;
      setCount(diaryParts(saved.log).entries.length);
      setText('');
      setError('');
      setSavedTime(saved.entry.time);
      clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSavedTime(''),2200);
    } catch {
      setError('기록을 저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return <>
    <div className="hos-diary-heading"><strong><Clock size={15} aria-hidden="true"/> 한 줄 기록</strong><span>{count}건 · 시각 자동 저장</span></div>
    <form className="hos-diary-quick" onSubmit={save}>
      <textarea rows={4} aria-label="한 줄 기록" value={text} onChange={event=>{setText(event.target.value);setError('');}} placeholder="지금의 생각이나 상태를 기록하세요"/>
      <button className="btn btn-primary" disabled={!text.trim()} type="submit">추가</button>
    </form>
    {savedTime && <small role="status">{savedTime} 기록 저장됨</small>}
    {error && <small role="alert">{error}</small>}
  </>;
}

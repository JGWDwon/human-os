import { useEffect, useRef, useState } from 'react';
import { Moon, X } from 'lucide-react';
import { recoveryClock, readSleepInterval } from '../utils/recovery.mjs';
import { inferBedDateType } from '../utils/time-model.mjs';
import { storage } from '../utils/storage';

function missingSleep(now = new Date()) {
  const { date, nowMinute } = recoveryClock(now);
  const log = storage.getDailyLogByDate(date);
  if (readSleepInterval(date, log, nowMinute)) return null;
  return {date, bedTime:log.bedTime || '', wakeTime:log.wakeTime || '', bedDateType:log.bedDateType || 'auto'};
}

export default function SleepReminder() {
  const [record,setRecord] = useState(missingSleep);
  const [error,setError] = useState('');
  const day = useRef(recoveryClock(new Date()).date);
  const dialog = useRef(null);

  useEffect(() => {
    const checkNewDay = () => {
      const now = new Date();
      const date = recoveryClock(now).date;
      if (date === day.current || document.visibilityState === 'hidden') return;
      day.current = date;
      setRecord(missingSleep(now));
      setError('');
    };
    window.addEventListener('focus',checkNewDay);
    document.addEventListener('visibilitychange',checkNewDay);
    return () => {
      window.removeEventListener('focus',checkNewDay);
      document.removeEventListener('visibilitychange',checkNewDay);
    };
  },[]);
  useEffect(() => {
    if (record && dialog.current && !dialog.current.open) dialog.current.showModal();
  },[record]);

  if (!record) return null;
  const dismiss = () => { dialog.current?.close(); setRecord(null); setError(''); };
  const change = (key,value) => { setRecord(prev => ({...prev,[key]:value})); setError(''); };
  const save = event => {
    event.preventDefault();
    const now = recoveryClock(new Date());
    const {date,bedTime,wakeTime} = record;
    const bedDateType = record.bedDateType === 'auto' ? inferBedDateType(bedTime,wakeTime) : record.bedDateType;
    if (date !== now.date || !readSleepInterval(date,{bedTime,wakeTime,bedDateType},now.nowMinute)) {
      setError('취침·기상 시각과 취침 날짜를 확인해 주세요.');
      return;
    }
    try { storage.saveDailyLog(date,{bedTime,wakeTime,bedDateType}); dismiss(); }
    catch { setError('저장하지 못했어요. 다시 시도해 주세요.'); }
  };

  return <dialog ref={dialog} className="hos-sleep-reminder glass-panel" aria-labelledby="hos-sleep-title"
    onCancel={event=>{event.preventDefault();dismiss();}}>
    <header>
      <h2 id="hos-sleep-title"><Moon size={20} aria-hidden="true" /> 오늘 수면 기록</h2>
      <button type="button" className="btn btn-secondary" aria-label="수면 기록 알림 닫기" onClick={dismiss}><X size={20} aria-hidden="true" /></button>
    </header>
    <p>오늘의 취침·기상 시각을 기록해 주세요.</p>
    <form onSubmit={save}>
      <div className="hos-sleep-reminder-fields">
        <label>취침 시각<input type="time" required value={record.bedTime} onChange={e=>change('bedTime',e.target.value)}/></label>
        <label>기상 시각<input type="time" required value={record.wakeTime} onChange={e=>change('wakeTime',e.target.value)}/></label>
      </div>
      <label>취침 날짜<select value={record.bedDateType} onChange={e=>change('bedDateType',e.target.value)}>
        <option value="auto">자동 선택</option><option value="prev">전날 취침</option><option value="same">당일 취침</option>
      </select></label>
      {error && <p role="alert" className="hos-sleep-reminder-error">{error}</p>}
      <footer>
        <button type="button" className="btn btn-secondary" onClick={dismiss}>나중에 등록</button>
        <button type="submit" className="btn btn-primary">수면 기록 저장</button>
      </footer>
    </form>
  </dialog>;
}

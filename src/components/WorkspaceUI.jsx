export function FocusClock({label, remaining, total, running, paused, meal=false, subject, mode}) {
  const fraction = Number.isFinite(total) && total > 0 && Number.isFinite(remaining)
    ? Math.max(0, Math.min(1, remaining / total)) : 0;
  return <div className="hos-clock" data-meal={meal ? 'yes' : 'no'}>
    <svg className="hos-clock-ring" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="none" stroke="var(--panel-border)" strokeWidth="3"/>
      {!meal && <circle cx="60" cy="60" r="54" fill="none" stroke="var(--hos-blue)" strokeWidth="4" pathLength="100" strokeDasharray={`${fraction*100} 100`} strokeLinecap="round" transform="rotate(-90 60 60)"/>}
    </svg>
    <div className="hos-clock-face"><span>{meal ? '식사 시간' : (subject || '과목 선택')}</span><strong>{label}</strong><span>{running ? '진행 중' : paused ? '일시정지' : (mode || '시작할 준비')}</span></div>
  </div>;
}
export function StudyMetric({title, minutes, hint, progress}) {
  const safe = Math.max(0, Number(minutes) || 0);
  const pct = Math.max(0, Math.min(100, Number(progress) || 0));
  return <div className="hos-study-metric"><span>{title}</span><strong>{Math.floor(safe/60)}<small>시간</small> {Math.floor(safe%60)}<small>분</small></strong><div className="hos-progress" role="progressbar" aria-label={title+' 목표 달성률'} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><span style={{width:pct+'%'}}/></div><span>{hint}</span></div>;
}

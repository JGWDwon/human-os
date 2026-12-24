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
export function StudyMetric({ title, minutes, goals, caption }) {
  const elapsed = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  const targets = [...new Set(goals.filter(goal => Number.isFinite(goal) && goal > 0))].sort((a, b) => a - b);
  const max = (targets.at(-1) ?? 0) * 60;
  const fill = max ? Math.min(100, (elapsed / max) * 100) : 0;
  const time = `${Math.floor(elapsed / 60)}시간 ${Math.floor(elapsed % 60)}분`;

  return (
    <div className="hos-study-metric">
      <span>{title}</span>
      <strong>{Math.floor(elapsed / 60)}<small>시간</small> {Math.floor(elapsed % 60)}<small>분</small></strong>
      {caption && <small className="hos-timer-routine-goal">{caption}</small>}
      {max > 0 && (
        <div className="hos-goal-gauge" role="progressbar" aria-label={title + ' 목표'}
          aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(elapsed, max)}
          aria-valuetext={`${time}, 목표 ${targets.map(hours => hours + '시간').join(', ')}`}>
          <span className="hos-goal-gauge-fill" style={{ width: fill + '%' }} />
          {targets.map(hours => (
            <span key={hours} className="hos-goal-tick" style={{ left: ((hours * 60 / max) * 100) + '%' }}
              data-end={hours * 60 === max} data-reached={elapsed >= hours * 60} aria-hidden="true">
              <span>{hours}h</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

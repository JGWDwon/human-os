import { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getTimerRoutine, ROUTINE_PHASES, routinePhasePeriod, routineStartNotice } from '../utils/timerRoutine.mjs';
import './timer-routine.css';

const MINUTE = 60_000;
const minuteStamp = now => Math.floor(now / MINUTE) * MINUTE;

export function useTimerRoutine() {
  const [stamp,setStamp] = useState(() => minuteStamp(Date.now()));
  useEffect(() => {
    let timeout;
    const refresh = () => {
      const now = Date.now();
      const minute = minuteStamp(now);
      setStamp(minute);
      clearTimeout(timeout);
      timeout = setTimeout(refresh, minute + MINUTE - now);
    };
    refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('pageshow',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[]);
  return useMemo(() => getTimerRoutine(stamp),[stamp]);
}

export default function TimerRoutine({routine, vacation, todayMinutes}) {
  const {phase,dayType,current,next,rows,currentRow,hospitalNote} = routine;
  const goal = !vacation && phase?.goal;
  return (
    <details className="hos-timer-routine">
      <summary>
        <span className="hos-timer-routine-heading">
          <span className="hos-timer-routine-title">하루 시간표 <ChevronDown size={14} aria-hidden="true" /></span>
          <span>{phase ? <>{phase.name} <span className="hos-timer-routine-period">{routinePhasePeriod(phase)}</span></> : routineStartNotice}</span>
        </span>
        <span className="hos-timer-routine-plan">
          {vacation ? '오늘은 휴가일' : <><span>{current.start}~{current.end} {current.label}</span><span className="hos-timer-routine-next">→ {next.start} {next.label}</span></>}
        </span>
        {!vacation && hospitalNote && <span className="hos-timer-routine-note">병원 가는 날은 12:20 재개</span>}
        {todayMinutes !== undefined && <span className="hos-timer-routine-note">
          오늘 순공 {Math.floor(todayMinutes / 60)}시간 {todayMinutes % 60}분{goal && ` / 시간표 목표 ${goal}`}
        </span>}
      </summary>

      <div className="hos-timer-routine-tables">
        <div className="hos-timer-routine-table-wrap">
          <table>
            <caption>하루 시간표 · 한국 시각</caption>
            <thead><tr><th scope="col">시간</th><th scope="col" data-today={!vacation && dayType === 'weekday'}>평일</th><th scope="col">병원 방문일</th><th scope="col" data-today={!vacation && dayType === 'weekend'}>주말</th></tr></thead>
            <tbody>{rows.map(entry => {
              const active = !vacation && entry.start === currentRow;
              return <tr key={entry.start} data-current={active}>
                <th scope="row"><span className="hos-timer-routine-time">{entry.start}~{entry.end}</span>{active && <span className="hos-timer-routine-current">현재</span>}</th>
                <td>{entry.weekday}</td><td>{entry.hospital}</td><td>{entry.weekend}</td>
              </tr>;
            })}</tbody>
            <tfoot><tr><th scope="row">18시 이전 순공 목표</th><td>7시간</td><td>6시간 10분</td><td>8시간</td></tr></tfoot>
          </table>
        </div>

        <div className="hos-timer-routine-table-wrap">
          <table>
            <caption>단계별 공부시간 계획</caption>
            <thead><tr><th scope="col">단계</th><th scope="col">기간</th><th scope="col">저녁 공부</th><th scope="col">하루 순공 목표</th></tr></thead>
            <tbody>{ROUTINE_PHASES.map(item => {
              const active = item === phase;
              return <tr key={item.start} data-current={active}>
                <th scope="row">{item.name}{active && <span className="hos-timer-routine-current">현재</span>}</th>
                <td className="hos-timer-routine-time">{routinePhasePeriod(item)}</td>
                <td>{item.evening === '선택 복습' ? item.evening : `19:00~${item.endTime}`}</td>
                <td>{item.goal}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

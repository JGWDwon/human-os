import { unionMinutes } from '../utils/time-model.mjs';
import { minute, sleepInterval, plannerClip } from '../utils/time-model.mjs';
import React, { useState, useMemo, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { storage, getSubjectColor, calculateSleepDuration } from '../utils/storage';
import { recordedMinutes, readPomodoroRecords } from '../utils/recordCoverage';

// 24 Hours starting at 05:00 to 04:00 next morning (matching 05:00 AM daily start study planner)
const PLANNER_HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4];

const changeDayBy = (dateStr, delta) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  target.setDate(target.getDate() + delta);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getHourDisplayLabel = (h) => {
  if (h === 0 || h === 12) return '12';
  if (h > 12) return String(h - 12);
  return String(h);
};

const formatTimeRange = (minutes) => {
  if (!minutes || minutes <= 0) return '0분';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return `${h}시간 ${m > 0 ? m + '분' : ''}`;
  return `${m}분`;
};

const formatCompactTime = (minutes) => {
  if (!minutes || minutes <= 0) return '0분';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
};

// Extract or compute session time range
const getSessionRange = (ts) => {
  const timeLabel = typeof ts === 'string' ? ts : (ts.time || '');
  const minutesVal = typeof ts === 'object' && ts.minutes ? ts.minutes : 25;
  const timeOnly = timeLabel.includes('T') ? timeLabel.split('T')[1].substring(0, 5) : timeLabel.substring(0, 5);

  if (typeof ts === 'object' && ts.startTime && ts.endTime) {
    return {
      startTime: ts.startTime,
      endTime: ts.endTime,
      minutes: minutesVal
    };
  }

  // Fallback: calculate startTime from endTime - minutesVal
  const [endH, endM] = timeOnly.split(':').map(Number);
  const endTotalMins = (isNaN(endH) ? 0 : endH) * 60 + (isNaN(endM) ? 0 : endM);
  const startTotalMins = (endTotalMins - minutesVal + 1440) % 1440;
  const startH = Math.floor(startTotalMins / 60);
  const startM = startTotalMins % 60;
  const startStr = `${startH.toString().padStart(2, '0')}:${startM.toString().padStart(2, '0')}`;

  return {
    startTime: startStr,
    endTime: timeOnly,
    minutes: minutesVal
  };
};

// Build 24x6 active matrix for a given date with 5-minute half-block resolution and subject colors
const buildActiveMatrixForDate = (dateStr, subjectsList = null, coverage = null) => {
  const dayData = coverage?.label === '미도래' ? null : storage.getPomodoroByDate(dateStr);
  const timestamps = dayData?.timestamps || [];

  // matrix[hour_0_to_23][block_0_to_5] = { left, right, leftColor, rightColor, leftSubject, rightSubject, leftType, rightType }
  const matrix = Array.from({ length: 24 }, () =>
    Array.from({ length: 6 }, () => ({
      left: false,
      right: false,
      leftColor: null,
      rightColor: null,
      leftSubject: null,
      rightSubject: null,
      leftType: null,
      rightType: null
    }))
  );

  let totalLectureMinutes = 0;
  let totalReviewMinutes = 0;
  let totalMealMinutes = 0;
  let totalSleepMinutes = 0;

  // 1. Map sleep session (lifestyle foundation) in calm violet (#8b5cf6)
  // 플래너 레이아웃은 [5시~23시] (당일 새벽/주간/야간) + [0시~4시] (당일 밤이 이어지는 익일 새벽) 순서입니다.
  // A) 당일 아침 기상 수면 (todayLog):
  //    - 당일 오전 05:00(300분) ~ 기상 시각(wTotal)까지를 당일 상단(h = 5..23)에만 표시
  //    - 하단(h = 0..4)은 당일 밤(오늘 밤) 영역이므로 아침 수면을 절대 하단에 칠하지 않음!
  // B) 당일 밤 취침 수면 (nextLog):
  //    - 익일 아침 기상 기록(nextLog)이 있을 때만 당일 밤(h = 23) 및 익일 새벽(h = 0..4)에 표시
  //    - 오늘 밤처럼 아직 도래하지 않은 날(nextLog 없음)은 하단이 100% 빈칸(미수면 상태)으로 유지됨
  const sleepColor = '#8b5cf6';
  const sleepSubject = '수면';

  const markSleepRange = (targetHStart, targetHEnd, rangeStartMin, rangeEndMin) => {
    if (rangeEndMin <= rangeStartMin) return;
    for (let h = targetHStart; h <= targetHEnd; h++) {
      for (let b = 0; b < 6; b++) {
        const blockStart = h * 60 + b * 10;

        const leftStart = blockStart;
        const leftEnd = blockStart + 5;
        const leftOverlap = Math.max(0, Math.min(rangeEndMin, leftEnd) - Math.max(rangeStartMin, leftStart));
        if (leftOverlap >= 2.5) {
          matrix[h][b].left = true;
          matrix[h][b].leftColor = sleepColor;
          matrix[h][b].leftSubject = sleepSubject;
          matrix[h][b].leftType = 'sleep';
        }

        const rightStart = blockStart + 5;
        const rightEnd = blockStart + 10;
        const rightOverlap = Math.max(0, Math.min(rangeEndMin, rightEnd) - Math.max(rangeStartMin, rightStart));
        if (rightOverlap >= 2.5) {
          matrix[h][b].right = true;
          matrix[h][b].rightColor = sleepColor;
          matrix[h][b].rightSubject = sleepSubject;
          matrix[h][b].rightType = 'sleep';
        }
      }
    }
  };

  const eventClips = [];
  for (const offset of [-1,0,1]) {
    const wakeDate = changeDayBy(dateStr, offset);
    const log = storage.getDailyLogByDate(wakeDate);
    if (!log?.bedTime || !log?.wakeTime) continue;
    try {
      const kind = log.bedDateType || (log.bedTime > log.wakeTime ? 'prev' : 'same');
      const event = sleepInterval(wakeDate, log.bedTime, log.wakeTime, kind);
      const clip = plannerClip(dateStr,event);
      if (!clip) continue;
      eventClips.push(clip);
      totalSleepMinutes += clip.end - clip.start;
      const a = clip.start + 300, b = clip.end + 300;
      markSleepRange(5,23,a,Math.min(b,1440));
      markSleepRange(0,4,Math.max(0,a-1440),b-1440);
    } catch { /* invalid record: do not invent a sleep interval */ }
  }

  // 2. Map study sessions (lecture / review) over sleep if any
  const adjacent = [-1,0,1].flatMap(offset => {
    const day = changeDayBy(dateStr,offset);
    return (storage.getPomodoroByDate(day)?.timestamps || []).map(ts => ({ts,day}));
  });
  adjacent.forEach(({ts,day}) => {
    const { startTime, endTime } = getSessionRange(ts);
    const subject = typeof ts === 'object' && ts.subject ? ts.subject : null;
    const activityType = typeof ts === 'object' && ts.activityType ? ts.activityType : 'review';
    const color = getSubjectColor(subject, subjectsList);
    const mins = typeof ts === 'object' && ts.minutes ? Number(ts.minutes) : 25;

    let clip;
    try {
      const end = minute(day,endTime);
      let start = minute(day,startTime);
      if (start >= end) start -= 1440;
      clip = plannerClip(dateStr,{start,end,type:activityType});
    } catch { return; }
    if (!clip) return;
    eventClips.push(clip);
    if (activityType === 'lecture') totalLectureMinutes += clip.end-clip.start;
    else totalReviewMinutes += clip.end-clip.start;
    const startTotal = clip.start + 300, endTotal = clip.end + 300;
    for (let h = 0; h < 24; h++) {
      for (let b = 0; b < 6; b++) {
        const blockStart = h * 60 + b * 10;

        // Left half (:00 ~ :05 of this 10-minute block)
        const leftStart = blockStart;
        const leftEnd = blockStart + 5;
        const leftOverlap = Math.max(0, Math.min(endTotal, leftEnd) - Math.max(startTotal, leftStart));
        const leftWrapped = endTotal > 1440
          ? Math.max(0, Math.min(endTotal - 1440, leftEnd) - Math.max(startTotal - 1440, leftStart))
          : 0;

        if ((h>=5 ? leftOverlap : leftWrapped) >= 2.5) {
          matrix[h][b].left = true;
          matrix[h][b].leftColor = color;
          matrix[h][b].leftSubject = subject;
          matrix[h][b].leftType = activityType;
        }

        // Right half (:05 ~ :10 of this 10-minute block)
        const rightStart = blockStart + 5;
        const rightEnd = blockStart + 10;
        const rightOverlap = Math.max(0, Math.min(endTotal, rightEnd) - Math.max(startTotal, rightStart));
        const rightWrapped = endTotal > 1440
          ? Math.max(0, Math.min(endTotal - 1440, rightEnd) - Math.max(startTotal - 1440, rightStart))
          : 0;

        if ((h>=5 ? rightOverlap : rightWrapped) >= 2.5) {
          matrix[h][b].right = true;
          matrix[h][b].rightColor = color;
          matrix[h][b].rightSubject = subject;
          matrix[h][b].rightType = activityType;
        }
      }
    }
  });

  // Map meal sessions onto timetable in distinct warm orange
  const meals = [-1,0,1].flatMap(offset => { const day=changeDayBy(dateStr,offset); return (storage.getMealsByDate(day)||[]).map(m=>({...m,day})); });
  totalMealMinutes = 0;
  meals.forEach(m => {
    const startTime = m.startTime;
    const endTime = m.endTime;
    if (!startTime || !endTime) return;
    const subject = '식사';
    const color = '#fb923c'; // Warm Orange for meals
    let clip;
    try { const end=minute(m.day,endTime); let start=minute(m.day,startTime); if(start>=end) start-=1440; clip=plannerClip(dateStr,{start,end,type:'meal'}); } catch {return;}
    if(!clip)return;
    eventClips.push(clip);
    totalMealMinutes += clip.end-clip.start;
    const startTotal=clip.start+300, endTotal=clip.end+300;
    for (let h = 0; h < 24; h++) {
      for (let b = 0; b < 6; b++) {
        const blockStart = h * 60 + b * 10;

        const leftStart = blockStart;
        const leftEnd = blockStart + 5;
        const leftOverlap = Math.max(0, Math.min(endTotal, leftEnd) - Math.max(startTotal, leftStart));
        const leftWrapped = endTotal > 1440
          ? Math.max(0, Math.min(endTotal - 1440, leftEnd) - Math.max(startTotal - 1440, leftStart))
          : 0;

        if ((h>=5 ? leftOverlap : leftWrapped) >= 2.5) {
          matrix[h][b].left = true;
          matrix[h][b].leftColor = color;
          matrix[h][b].leftSubject = subject;
          matrix[h][b].leftType = 'meal';
        }

        const rightStart = blockStart + 5;
        const rightEnd = blockStart + 10;
        const rightOverlap = Math.max(0, Math.min(endTotal, rightEnd) - Math.max(startTotal, rightStart));
        const rightWrapped = endTotal > 1440
          ? Math.max(0, Math.min(endTotal - 1440, rightEnd) - Math.max(startTotal - 1440, rightStart))
          : 0;

        if ((h>=5 ? rightOverlap : rightWrapped) >= 2.5) {
          matrix[h][b].right = true;
          matrix[h][b].rightColor = color;
          matrix[h][b].rightSubject = subject;
          matrix[h][b].rightType = 'meal';
        }
      }
    }
  });

  for (const offset of [-1,0,1]) {
    const day=changeDayBy(dateStr,offset);
    for (const r of storage.getDailySessions(day).filter(r=>r.type==='rest')) {
      try {const end=minute(day,r.endTime); let start=minute(day,r.startTime); if(start>=end)start-=1440; const c=plannerClip(dateStr,{start,end,type:'rest'}); if(!c)continue; eventClips.push(c);
        for(let m=0;m<1440;m+=5){if(Math.min(m+5,c.end)-Math.max(m,c.start)<2.5)continue; const clock=(m+300)%1440,h=Math.floor(clock/60),b=Math.floor(clock%60/10),side=clock%10===0?'left':'right'; const cell=matrix[h][b]; if(!cell[side]){cell[side]=true;cell[side+'Color']='#64748b';cell[side+'Subject']='휴식';cell[side+'Type']='rest';}}
      }catch{}
    }
  }
  let conflictMinutes=0;
  for(let m=0;m<1440;m++){const matches=eventClips.filter(c=>c.start<=m&&m<c.end); if(matches.length>1) conflictMinutes++;}
  return {
    conflictMinutes,
    totalMinutes: unionMinutes(eventClips.filter(c=>c.type==='lecture'||c.type==='review')),
    calendarMinutes: coverage?.minutes ?? (dayData?.totalMinutes || 0),
    recordLabel: eventClips.some(c=>c.type==='lecture'||c.type==='review') ? null : (coverage?.label ?? (coverage?.minutes > 0 ? '상세 없음' : null)),
    totalLectureMinutes,
    totalReviewMinutes,
    totalMealMinutes,
    totalSleepMinutes,
    sessionCount: timestamps.length,
    matrix
  };
};

// Generate informative tooltip for each block with subject info & activity type
const getBlockTooltip = (prefix, h, b, cell) => {
  const startMin = b * 10;
  const endMin = (b + 1) * 10;
  const startStr = `${h}:${startMin.toString().padStart(2, '0')}`;
  const endStr = `${(h+Math.floor(endMin/60))%24}:${(endMin%60).toString().padStart(2, '0')}`;
  if(cell.left && cell.right && (cell.leftType!==cell.rightType || cell.leftSubject!==cell.rightSubject)) return `${prefix} ${startStr} ~ ${h}:${String(startMin+5).padStart(2,'0')} ${cell.leftSubject||cell.leftType} / ${h}:${String(startMin+5).padStart(2,'0')} ~ ${endStr} ${cell.rightSubject||cell.rightType}`;
  const sub = cell.leftSubject || cell.rightSubject;
  const type = cell.leftType || cell.rightType || 'review';

  if (type === 'rest') return `${prefix} 휴식 ${startStr} ~ ${endStr}`;
  if (type === 'meal' || sub === '식사') {
    return `${prefix} [🍱 식사] ${startStr} ~ ${endStr}`;
  }
  if (type === 'sleep' || sub === '수면') {
    return `${prefix} [💤 수면] ${startStr} ~ ${endStr}`;
  }

  const typeBadge = type === 'lecture' ? '🎧 강의' : '📖 복습';
  const subTag = sub ? `[${sub}] ` : '';

  if (cell.left && cell.right) {
    return `${prefix} ${subTag}${typeBadge} ${startStr} ~ ${endStr} (10분 집중)`;
  }
  if (cell.left && !cell.right) {
    const halfEnd = `${h}:${(startMin + 5).toString().padStart(2, '0')}`;
    return `${prefix} ${subTag}${typeBadge} ${startStr} ~ ${halfEnd} (반 칸 / 5분 집중)`;
  }
  if (!cell.left && cell.right) {
    const halfStart = `${h}:${(startMin + 5).toString().padStart(2, '0')}`;
    return `${prefix} ${subTag}${typeBadge} ${halfStart} ~ ${endStr} (반 칸 / 5분 집중)`;
  }
  return `${prefix} ${startStr} ~ ${endStr} (휴식)`;
};

// Helper to compute fill style: hatched stripes for lecture, solid for review/meal/sleep
const getBlockFillStyle = (isActive, color, type) => {
  if (!isActive) return 'transparent';
  if (type === 'lecture') {
    return `repeating-linear-gradient(45deg, ${color}, ${color} 3px, rgba(0,0,0,0.42) 3px, rgba(0,0,0,0.42) 6px)`;
  }
  if (type === 'sleep') {
    return '#8b5cf6';
  }
  return color;
};

// Subcomponent for rendering a 10-minute block with 5-minute half-block capability and subject colors
function TimetableBlock({ cell, fallbackColor, inactiveBg = 'rgba(255,255,255,0.04)', tooltip = '' }) {
  const left = !!cell?.left;
  const right = !!cell?.right;
  const isFull = left && right;
  const hasActive = left || right;

  const leftColor = cell?.leftColor || fallbackColor;
  const rightColor = cell?.rightColor || fallbackColor;
  const borderColor = isFull
    ? (leftColor === rightColor ? leftColor : 'rgba(255,255,255,0.45)')
    : (hasActive ? (left ? leftColor : rightColor) : 'rgba(255,255,255,0.05)');

  return (
    <div
      title={tooltip}
      style={{
        flex: 1,
        height: '100%',
        display: 'flex',
        background: inactiveBg,
        border: hasActive
          ? `1px solid ${borderColor}`
          : "1px solid var(--panel-border)",
        borderRadius: '2px',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      {/* Left 5-min half */}
      <div
        style={{
          width: '50%',
          height: '100%',
          background: getBlockFillStyle(left, leftColor, cell?.leftType),
          borderRight: isFull ? '1px solid rgba(0,0,0,0.15)' : "1px dashed var(--panel-border)",
          transition: 'background 0.15s'
        }}
      />
      {/* Right 5-min half */}
      <div
        style={{
          width: '50%',
          height: '100%',
          background: getBlockFillStyle(right, rightColor, cell?.rightType),
          transition: 'background 0.15s'
        }}
      />
    </div>
  );
}

export default function StudyTimetable({ 
  weekOffset: externalOffset, 
  setWeekOffset: externalSetOffset,
  hideNav = false 
}) {
  const [internalOffset, setInternalOffset] = useState(0);
  const weekOffset = externalOffset !== undefined ? externalOffset : internalOffset;
  const setWeekOffset = externalSetOffset !== undefined ? externalSetOffset : setInternalOffset;

  const [registeredSubjects, setRegisteredSubjects] = useState(() => storage.getSubjects());
  const [mealTick, setMealTick] = useState(0);
  const [dailyLogTick, setDailyLogTick] = useState(0);

  useEffect(() => {
    const handleSubs = () => setRegisteredSubjects(storage.getSubjects());
    const handleMeals = () => setMealTick(prev => prev + 1);
    const handleDailyLogs = () => setDailyLogTick(prev => prev + 1);
    window.addEventListener('subjects-updated', handleSubs);
    window.addEventListener('meals-updated', handleMeals);
    window.addEventListener('daily-logs-updated', handleDailyLogs);
    return () => {
      window.removeEventListener('subjects-updated', handleSubs);
      window.removeEventListener('meals-updated', handleMeals);
      window.removeEventListener('daily-logs-updated', handleDailyLogs);
    };
  }, []);

  // Dates computation
  const todayObj = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => {
    const d = todayObj;
    return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
  }, [todayObj]);

  // Selected week Sun ~ Sat based on weekOffset (달력 주기: 일요일 ~ 토요일)
  const { weekDays, weekRangeLabel } = useMemo(() => {
    const now = new Date(todayObj);
    now.setDate(now.getDate() + weekOffset * 7);

    // 0 is Sun, 1 is Mon ... 6 is Sat
    const dayOfWeek = now.getDay();
    const sunday = new Date(now);
    sunday.setDate(now.getDate() - dayOfWeek);

    const days = [];
    const records = readPomodoroRecords(localStorage);
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      const isToday = dateStr === todayStr;

      days.push({
        dateStr,
        dayName: dayNames[i],
        dateShort: `${d.getMonth() + 1}/${d.getDate()}`,
        isToday,
        data: buildActiveMatrixForDate(dateStr, registeredSubjects, recordedMinutes(records, dateStr, todayStr))
      });
    }

    const saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);
    const rangeLabel = `${sunday.getFullYear()}년 ${sunday.getMonth() + 1}월 ${sunday.getDate()}일 ~ ${saturday.getMonth() + 1}월 ${saturday.getDate()}일`;

    return { weekDays: days, weekRangeLabel: rangeLabel };
  }, [todayObj, todayStr, weekOffset, registeredSubjects, mealTick, dailyLogTick]);

  const { totalWeeklyMinutes, totalWeeklyLectureMinutes, totalWeeklyReviewMinutes, totalWeeklyMealMinutes, totalWeeklySleepMinutes } = useMemo(() => {
    let tot = 0;
    let lec = 0;
    let rev = 0;
    let meal = 0;
    let sleep = 0;
    weekDays.forEach(d => {
      tot += (d.data?.totalMinutes || 0);
      lec += (d.data?.totalLectureMinutes || 0);
      rev += (d.data?.totalReviewMinutes || 0);
      meal += (d.data?.totalMealMinutes || 0);
      sleep += (d.data?.totalSleepMinutes || 0);
    });
    return {
      totalWeeklyMinutes: tot,
      totalWeeklyLectureMinutes: lec,
      totalWeeklyReviewMinutes: rev,
      totalWeeklyMealMinutes: meal,
      totalWeeklySleepMinutes: sleep
    };
  }, [weekDays]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: hideNav ? '0' : '1rem' }}>
      
      {/* 주간 네비게이션 & 요약 바 */}
      {!hideNav && (
        <div style={{
          background: "var(--hos-subtle)",
          padding: '0.75rem 1rem',
          borderRadius: '12px',
          border: "1px solid var(--panel-border)",
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          {/* Week navigation buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={() => setWeekOffset(prev => prev - 1)}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem', fontSize: "0.875rem", display: 'flex', alignItems: 'center', gap: '0.2rem' }}
              title="지난주 보기"
            >
              <ChevronLeft size={16} /> 이전 주
            </button>
            
            <span style={{ fontSize: '0.88rem', fontWeight: 'bold', color: "var(--text-primary)", minWidth: '200px', textAlign: 'center' }}>
              {weekRangeLabel} {weekOffset === 0 && <span style={{ fontSize: "0.875rem", color: "var(--hos-green)", background: 'rgba(16, 185, 129, 0.15)', padding: '0.1rem 0.4rem', borderRadius: '4px', marginLeft: '0.3rem' }}>이번 주</span>}
            </span>

            <button
              onClick={() => setWeekOffset(prev => prev + 1)}
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem', fontSize: "0.875rem", display: 'flex', alignItems: 'center', gap: '0.2rem' }}
              title="다음주 보기"
            >
              다음 주 <ChevronRight size={16} />
            </button>

            {weekOffset !== 0 && (
              <button
                onClick={() => setWeekOffset(0)}
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.65rem', fontSize: "0.875rem", color: "var(--hos-green)", borderColor: 'rgba(16, 185, 129, 0.4)' }}
              >
                <RotateCcw size={13} style={{ marginRight: '0.25rem' }} /> 이번 주로
              </button>
            )}
          </div>

          {/* Weekly Total Time Badge with Lecture / Review Split */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '0.35rem 0.75rem', borderRadius: '8px' }}>
              <span style={{ fontSize: "0.875rem", color: 'var(--text-muted)' }}>주간 시간표 공부 (05시 기준):</span>
              <span style={{ fontSize: '0.92rem', fontWeight: 'bold', color: "var(--hos-green)" }}>
                {formatTimeRange(totalWeeklyMinutes)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(129, 140, 248, 0.3)', padding: '0.35rem 0.6rem', borderRadius: '8px' }}>
              <span style={{ fontSize: "0.875rem", color: "var(--hos-blue)", fontWeight: 'bold' }}>
                🎧 강의 {formatTimeRange(totalWeeklyLectureMinutes)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(52, 211, 153, 0.3)', padding: '0.35rem 0.6rem', borderRadius: '8px' }}>
              <span style={{ fontSize: "0.875rem", color: "var(--hos-green)", fontWeight: 'bold' }}>
                📖 복습 {formatTimeRange(totalWeeklyReviewMinutes)}
              </span>
            </div>
            {totalWeeklyMealMinutes > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(251, 146, 60, 0.12)', border: '1px solid rgba(251, 146, 60, 0.3)', padding: '0.35rem 0.6rem', borderRadius: '8px' }}>
                <span style={{ fontSize: "0.875rem", color: "var(--hos-orange)", fontWeight: 'bold' }}>
                  🍱 식사 {formatTimeRange(totalWeeklyMealMinutes)}
                </span>
              </div>
            )}
            {totalWeeklySleepMinutes > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(139, 92, 246, 0.12)', border: '1px solid rgba(139, 92, 246, 0.3)', padding: '0.35rem 0.6rem', borderRadius: '8px' }}>
                <span style={{ fontSize: "0.875rem", color: "var(--hos-purple)", fontWeight: 'bold' }}>
                  💤 수면 {formatTimeRange(totalWeeklySleepMinutes)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <p style={{fontSize:12,color:'var(--text-muted)',margin:0}}>시간표 합계는 상세 시각 기록만 오전 5시~익일 5시로 집계합니다. 기존 달력 기준 총계와 다를 수 있으며, 상세가 없는 기록은 추정하지 않습니다. 중첩 기록은 원본을 유지합니다.</p>
      {/* Main Weekly Timetable Container */}
      <div style={{ background: "var(--hos-subtle)", padding: '1.25rem', borderRadius: '14px', border: "1px solid var(--panel-border)" }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h3 style={{ fontSize: '1.05rem', margin: 0, color: 'var(--text-primary)', fontWeight: 'bold' }}>
              일~토 주간 타임테이블 (10분 그리드 · 5분 반칸 지원)
            </h3>
          </div>
            {/* Legend showing Review, Lecture, Half, Meal, Sleep and Break */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: "0.875rem", color: 'var(--text-muted)', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '11px', background: '#34d399', borderRadius: '2px', display: 'inline-block' }}></span>
                📖 복습·자습 (솔리드)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{
                  width: '12px',
                  height: '11px',
                  background: 'repeating-linear-gradient(45deg, #818cf8, #818cf8 2px, rgba(0,0,0,0.45) 2px, rgba(0,0,0,0.45) 4px)',
                  border: '1px solid #818cf8',
                  borderRadius: '2px',
                  display: 'inline-block'
                }}></span>
                🎧 강의 수강 (사선 빗금)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{
                  width: '12px',
                  height: '11px',
                  background: 'linear-gradient(to right, #34d399 50%, rgba(255,255,255,0.06) 50%)',
                  border: "1px solid var(--panel-border)",
                  borderRadius: '2px',
                  display: 'inline-block'
                }}></span>
                5분 (반칸)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '11px', background: '#fb923c', borderRadius: '2px', display: 'inline-block' }}></span>
                🍱 식사 (오렌지)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '11px', background: '#8b5cf6', borderRadius: '2px', display: 'inline-block' }}></span>
                💤 수면 (보라)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span style={{ width: '12px', height: '11px', background: "var(--hos-subtle)", border: "1px solid var(--panel-border)", borderRadius: '2px', display: 'inline-block' }}></span>
                휴식 (빈칸)
              </span>
            </div>
          </div>

          {/* Subject Color Legend */}
          {registeredSubjects && registeredSubjects.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem', background: "var(--hos-subtle)", padding: '0.35rem 0.65rem', borderRadius: '6px', border: "1px solid var(--panel-border)" }}>
              <span style={{ fontSize: "0.875rem", color: 'var(--text-muted)', fontWeight: 'bold' }}>과목별 색상:</span>
              {registeredSubjects.map(s => {
                const color = getSubjectColor(s, registeredSubjects);
                return (
                  <span key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: "0.875rem", color: "var(--text-primary)", background: "var(--hos-subtle)", padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: color, display: 'inline-block' }} />
                    {s}
                  </span>
                );
              })}
            </div>
          )}

          {/* Timetable Grid Container */}
          <div className="hos121-table-scroll" style={{ overflowX: 'auto', paddingBottom: '0.5rem' }}>
            <div className="hos121-table" style={{ display: 'inline-flex', flexDirection: 'column', minWidth: '650px', width: '100%', background: '#0a0f1d', borderRadius: '10px', padding: '0.75rem', border: "1px solid var(--panel-border)" }}>
              
              {/* Header Row: Days of Week (통일된 78px 높이 및 3단 레이아웃) */}
              <div style={{ display: 'flex', alignItems: 'stretch', borderBottom: "2px solid var(--panel-border)", paddingBottom: '0.45rem', marginBottom: '0.35rem' }}>
                {/* Time Label Column Header */}
                <div className="hos121-time-label" style={{ width: '48px', textAlign: 'center', fontSize: "0.875rem", color: 'var(--text-muted)', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  시간
                </div>

                {/* 7 Days Columns */}
                {weekDays.map(day => {
                  const isSun = day.dayName === '일';
                  const isSat = day.dayName === '토';
                  const dayColor = day.isToday 
                    ? '#34d399' 
                    : isSun 
                      ? '#f87171' 
                      : isSat 
                        ? '#60a5fa' 
                        : 'var(--text-primary)';

                  return (
                    <div key={day.dateStr} className="hos121-day-track" style={{ flex: 1, padding: '0 3px', display: 'flex', flexDirection: 'column' }}>
                      <div style={{
                        background: day.isToday ? 'rgba(16, 185, 129, 0.16)' : "var(--hos-subtle)",
                        border: day.isToday ? '1.5px solid #10b981' : "1px solid var(--panel-border)",
                        borderRadius: '7px',
                        padding: '0.35rem 0.2rem',
                        minHeight: '112px', height: '100%',
                        boxSizing: 'border-box',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-start', gap: '5px',
                        alignItems: 'center',
                        textAlign: 'center',
                        boxShadow: day.isToday ? "none" : 'none'
                      }}>
                        {/* 1단: 요일 + 일자 + 오늘 뱃지 */}
                        <div className="hos121-day-date" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px', width: '100%', lineHeight: 1 }}>
                          <span style={{ fontSize: "0.875rem", fontWeight: 'bold', color: dayColor }}>
                            {day.dayName}
                          </span>
                          <span style={{ fontSize: "0.78rem", color: 'var(--text-muted)' }}>
                            {day.dateShort}
                          </span>
                          {day.isToday && (
                            <span style={{
                              fontSize: "0.78rem",
                              color: "var(--hos-green)",
                              background: 'rgba(16, 185, 129, 0.22)',
                              border: '1px solid rgba(16, 185, 129, 0.4)',
                              padding: '1px 3px',
                              borderRadius: '3px',
                              fontWeight: 'bold',
                              lineHeight: 1
                            }}>
                              오늘
                            </span>
                          )}
                        </div>

                        {/* 2단: 순공 총 시간 */}
                        <div style={{
                          fontSize: "0.875rem",
                          fontWeight: 'bold',
                          color: day.data.totalMinutes > 0 ? "var(--hos-green)" : "var(--text-secondary)",
                          lineHeight: 1.1,
                          letterSpacing: '-0.3px'
                        }}>
                          {day.data.recordLabel ?? formatCompactTime(day.data.totalMinutes)}
                        </div>

                        {/* 3단: 소형 뱃지 영역 (강의 / 복습 / 수면) */}
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '100%',
                          minHeight: '22px'
                        }}>
                          {day.data.totalMinutes > 0 && (
                            <div style={{
                              fontSize: "0.78rem",
                              display: 'flex', flexDirection: 'column', alignItems: 'center',
                              justifyContent: 'center',
                              gap: '3px',
                              whiteSpace: 'nowrap',
                              lineHeight: 1
                            }}>
                              {day.data.totalLectureMinutes > 0 && (
                                <span style={{
                                  color: "var(--hos-blue)",
                                  background: 'rgba(99, 102, 241, 0.16)',
                                  padding: '1px 3px',
                                  borderRadius: '2px',
                                  fontWeight: '500'
                                }}>
                                  🎧{formatCompactTime(day.data.totalLectureMinutes)}
                                </span>
                              )}
                              {day.data.totalReviewMinutes > 0 && (
                                <span style={{
                                  color: "var(--hos-green)",
                                  background: 'rgba(16, 185, 129, 0.16)',
                                  padding: '1px 3px',
                                  borderRadius: '2px',
                                  fontWeight: '500'
                                }}>
                                  📖{formatCompactTime(day.data.totalReviewMinutes)}
                                </span>
                              )}
                            </div>
                          )}
                          {day.data.conflictMinutes > 0 && <span title="원본 기록을 유지했습니다. 겹치는 수면·학습·식사·휴식 기록을 확인하세요." style={{color:"var(--hos-red)",fontSize:11}}>중첩 {day.data.conflictMinutes}분</span>}
                          {day.data.totalSleepMinutes > 0 && (
                            <div style={{
                              fontSize: "0.78rem",
                              color: "var(--hos-purple)",
                              background: 'rgba(139, 92, 246, 0.14)',
                              padding: '1px 4px',
                              borderRadius: '2px',
                              fontWeight: 'bold',
                              whiteSpace: 'nowrap',
                              lineHeight: 1
                            }}>
                              💤 {formatCompactTime(day.data.totalSleepMinutes)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rows: 24 Hours (5am to 4am next day) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {PLANNER_HOURS.map((h) => {
                  const isAM = h < 12;
                  const periodLabel = isAM ? '오전' : '오후';
                  const isNoonBoundary = h === 12;
                  const isMidnightBoundary = h === 0;

                  return (
                    <div
                      key={h}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        height: '18px',
                        borderTop: isNoonBoundary
                          ? '1px dashed rgba(251, 191, 36, 0.35)'
                          : isMidnightBoundary
                            ? '1px dashed rgba(125, 211, 252, 0.35)'
                            : 'none',
                        paddingTop: (isNoonBoundary || isMidnightBoundary) ? '2px' : '0',
                        marginTop: (isNoonBoundary || isMidnightBoundary) ? '2px' : '0'
                      }}
                    >
                      {/* AM/PM + Hour Number (e.g. 오전 5, ..., 오후 12, ..., 오전 4) */}
                      <div className="hos121-time-label"
                        style={{
                          width: '48px',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: '3px',
                          paddingRight: '5px',
                          fontFamily: 'monospace',
                          lineHeight: 1
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: '600',
                            color: isAM ? "var(--hos-blue)" : "var(--hos-gold)",
                            opacity: 0.9
                          }}
                        >
                          {periodLabel}
                        </span>
                        <span
                          style={{
                            fontSize: "0.875rem",
                            fontWeight: 'bold',
                            color: 'var(--text-muted)',
                            minWidth: '15px',
                            textAlign: 'right'
                          }}
                        >
                          {getHourDisplayLabel(h)}
                        </span>
                      </div>

                      {/* 7 Days 6-block tracks */}
                      {weekDays.map(day => (
                        <div key={day.dateStr} className="hos121-day-track" style={{ flex: 1, display: 'flex', gap: '2px', padding: '0 3px', height: '100%' }}>
                          {[0, 1, 2, 3, 4, 5].map(b => {
                            const cell = day.data.matrix[h]?.[b] || { left: false, right: false };
                            const fallbackColor = day.isToday ? '#34d399' : 'rgba(52, 211, 153, 0.75)';
                            const tooltip = getBlockTooltip(`${day.dayName}요일`, h, b, cell);
                            return (
                              <TimetableBlock
                                key={b}
                                cell={cell}
                                fallbackColor={fallbackColor}
                                tooltip={tooltip}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
        </div>



    </div>
  );
}

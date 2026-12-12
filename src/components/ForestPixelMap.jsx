import { inferBedDateType } from '../utils/time-model.mjs';
import { diaryParts, diaryPayload, updateDiaryEntry } from '../utils/diary-model.mjs';
import { useState, useEffect, useRef } from 'react';
import { TreePine, Trophy, Flame, ChevronLeft, ChevronRight, Moon, Check, Edit3, Save, Plus, Clock } from 'lucide-react';
import { storage, calculateSleepDuration } from '../utils/storage';
import confetti from 'canvas-confetti';

const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const changeDayBy = (dateStr, delta) => {
  if (!dateStr) return getLocalDateString();
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  target.setDate(target.getDate() + delta);
  return getLocalDateString(target);
};

export default function ForestPixelMap({ refreshTrigger, selectedDate, onDateSelect }) {
  const todayStr = getLocalDateString();
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ totalTrees: 0, totalDays: 0 });
  const [calendarInfo, setCalendarInfo] = useState({ year: 2026, month: 8, firstDay: 0 }); // month is 0-indexed
  const [viewDate, setViewDate] = useState(() => new Date());
  const [dailyLog, setDailyLog] = useState(() => storage.getDailyLogByDate(selectedDate));
  const [diaryText, setDiaryText] = useState(() => {
    const l = storage.getDailyLogByDate(selectedDate);
    return diaryParts(l).reflection;
  });
  const [diarySavedStatus, setDiarySavedStatus] = useState(false);
  const [quickDiaryLine, setQuickDiaryLine] = useState('');
  const [quickSavedTime, setQuickSavedTime] = useState('');
  const diaryInputRef = useRef(null);
  const [editingEntry,setEditingEntry]=useState(null);
  const [entryDraft,setEntryDraft]=useState('');
  const dirtyReflection=useRef(false);
  const entries=diaryParts(dailyLog).entries;

  const handlePrevMonth = () => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleTodayMonth = () => {
    setViewDate(new Date());
    onDateSelect?.(getLocalDateString());
  };

  const isCurrentMonth = () => {
    const now = new Date();
    return viewDate.getFullYear() === now.getFullYear() && viewDate.getMonth() === now.getMonth();
  };

  useEffect(() => {
    const log = storage.getDailyLogByDate(selectedDate);
    setDailyLog(log);
    setDiaryText(diaryParts(log).reflection);
    dirtyReflection.current=false; setEditingEntry(null); setQuickDiaryLine('');
    setDiarySavedStatus(false);
  }, [selectedDate]);
  useEffect(()=>{const log=storage.getDailyLogByDate(selectedDate);setDailyLog(log);if(!dirtyReflection.current)setDiaryText(diaryParts(log).reflection);},[refreshTrigger,selectedDate]);

  // 선택한 날짜의 월과 캘린더 뷰 월 동기화
  useEffect(() => {
    if (selectedDate) {
      const parts = selectedDate.split('-').map(Number);
      if (parts.length === 3) {
        const [y, m] = parts;
        setViewDate(prev => {
          if (prev.getFullYear() !== y || prev.getMonth() !== (m - 1)) {
            return new Date(y, m - 1, 1);
          }
          return prev;
        });
      }
    }
  }, [selectedDate]);

  useEffect(() => {
    const handleDailyLogsUpdate = (e) => {
      if (!e.detail || e.detail.date === selectedDate) {
        const log = storage.getDailyLogByDate(selectedDate);
        setDailyLog(log);
        if(!dirtyReflection.current)setDiaryText(diaryParts(log).reflection);
      }
    };
    window.addEventListener('daily-logs-updated', handleDailyLogsUpdate);
    return () => window.removeEventListener('daily-logs-updated', handleDailyLogsUpdate);
  }, [selectedDate]);

  const handleSleepTimeChange = (field, value) => {
    const updated = storage.saveDailyLog(selectedDate, { [field]: value });
    setDailyLog(updated);
  };

  // 일기는 자동 저장하지 않고 상태만 갱신
  const handleDiaryChange = (value) => {
    dirtyReflection.current=true;
    setDiaryText(value);
    setDiarySavedStatus(false);
  };

  // 수동 저장 버튼 클릭 또는 Ctrl+Enter 시에만 저장
  const handleManualSaveDiary = () => {
    const updated = storage.saveDailyLog(selectedDate, diaryPayload(diaryText,diaryParts(storage.getDailyLogByDate(selectedDate)).entries));
    dirtyReflection.current=false;
    setDailyLog(updated);
    setDiarySavedStatus(true);
    setTimeout(() => setDiarySavedStatus(false), 2000);
  };

  // 생각나는 그때그때 [HH:mm] 시간과 함께 한 줄씩 즉시 누적 저장 (JSON dailyLogs 연동)
  const handleAddQuickDiaryLine = (e) => {
    if (e) e.preventDefault();
    const trimmed = quickDiaryLine.trim();
    if (!trimmed) return;

    const now = new Date();
    const timeTag = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const parts=diaryParts(storage.getDailyLogByDate(selectedDate));
    const entry={id:`entry_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,text:trimmed,createdAt:now.toISOString(),time:timeTag};
    const updated=storage.saveDailyLog(selectedDate,diaryPayload(parts.reflection,[...parts.entries,entry]));
    setDailyLog(updated);
    setQuickDiaryLine('');
    setQuickSavedTime(timeTag);
    setDiarySavedStatus(true);
    setTimeout(() => {
      setQuickSavedTime('');
      setDiarySavedStatus(false);
    }, 2200);
  };

  const getDiaryPlaceholder = (satisfaction) => {
    if (satisfaction === 'high') {
      return '🔥 대만족! 오늘 가장 몰입되고 뿌듯했던 순간이나 배운 점을 한 줄로 기록해보세요.';
    }
    if (satisfaction === 'mid') {
      return '🌿 적당함! 꾸준히 나아간 오늘 하루, 기억하고 싶은 생각이나 내일의 계획을 적어보세요.';
    }
    if (satisfaction === 'low') {
      return '🌱 아쉬움! 지치거나 아쉬웠던 점, 또는 내일 다시 시작할 다짐을 가볍게 남겨보세요.';
    }
    return '오늘 하루의 한줄평이나 짧은 공부 일기를 자유롭게 남겨보세요. (저장 버튼 또는 Ctrl+Enter)';
  };

  const handleSelectSatisfaction = (level) => {
    const newLevel = dailyLog?.satisfaction === level ? null : level;
    const updated = storage.saveDailyLog(selectedDate, { satisfaction: newLevel });
    setDailyLog(updated);
    if (newLevel) {
      if (newLevel === 'high') {
        confetti({
          particleCount: 35,
          spread: 55,
          origin: { y: 0.85 },
          colors: ['#f97316', '#ef4444', '#10b981']
        });
      }
      setTimeout(() => {
        if (diaryInputRef.current) {
          const disclosure = diaryInputRef.current.closest("details");
          if (disclosure?.open) diaryInputRef.current.focus();
        }
      }, 80);
    }
  };

  useEffect(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    
    // Get data for the calendar view
    const monthlyHist = storage.getMonthlyHistory(year, month);
    const firstDay = new Date(year, month, 1).getDay();
    setCalendarInfo({ year, month, firstDay });
    setHistory(monthlyHist);
    setStats({totalTrees: monthlyHist.filter(d=>(d.totalMinutes||0)>=360).length});
  }, [refreshTrigger, viewDate, dailyLog]);

  const getColor = (status) => {
    switch(status) {
      case 'completed': return '#10b981'; // 8h+ (3단계 완벽 🌲)
      case 'level2': return '#059669'; // 7h+ (2단계 우수 🌳)
      case 'partial': return 'rgba(16, 185, 129, 0.65)'; // 6h+ (1단계 성장 🌿)
      case 'sprout': return 'rgba(52, 211, 153, 0.4)'; // 4h+ (새싹 🌱)
      case 'hibernation': return 'var(--accent-hibernation)'; // 🌴 휴가/휴면
      case 'none': default: return 'var(--hos-subtle)';
    }
  };

  const getTooltip = (dayData) => {
    const totalMins = dayData.totalMinutes || 0;
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    const timeDisplay = totalMins === 0 ? '0분' : h > 0 ? `${h}시간 ${m > 0 ? `${m}분` : ''}` : `${m}분`;
    
    let base = '';
    if (dayData.status === 'hibernation') base = `🌴 휴무/휴가 일자 (집중시간: ${timeDisplay})`;
    else if (totalMins >= 480) base = `🌲 3단계(8h+) 완벽 달성! (울창, 집중: ${timeDisplay})`;
    else if (totalMins >= 420) base = `🌳 2단계(7h+) 우수 달성! (도약, 집중: ${timeDisplay})`;
    else if (totalMins >= 360) base = `🌿 1단계(6h+) 기본 달성! (성장, 집중: ${timeDisplay})`;
    else if (totalMins >= 240) base = `🌱 4시간 달성 (새싹, 집중: ${timeDisplay})`;
    else base = `집중시간: ${timeDisplay} (6시간 달성 시 1단계 🌿)`;

    const dLog = storage.getDailyLogByDate(dayData.date);
    const extras = [];
    if (dLog?.bedTime && dLog?.wakeTime) {
      extras.push(`수면: ${dLog.bedTime}~${dLog.wakeTime}`);
    }
    if (dLog?.satisfaction) {
      const satText = dLog.satisfaction === 'high' ? '🔥 상' : dLog.satisfaction === 'mid' ? '🌿 중' : '🌱 하';
      extras.push(`성취도: ${satText}`);
    }
    if (dLog?.diary || dLog?.note) {
      const d = (dLog.diary || dLog.note).trim();
      extras.push(`한줄평: "${d.length > 20 ? d.slice(0, 20) + '...' : d}"`);
    }
    if (extras.length > 0) {
      return `${base} · ${extras.join(' · ')}`;
    }
    return base;
  };

  const monthNames = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
  const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
  const sleepDur = calculateSleepDuration(dailyLog?.bedTime, dailyLog?.wakeTime, dailyLog?.bedDateType);

  return (
    <div className="hos-forest" style={{ width: '100%', display: 'flex', flexDirection: 'column', borderTop: '3px solid var(--accent-primary)', height: '100%', gap: '0.75rem' }}>
      
      <section className="glass-panel hos-calendar">
      {/* 1. Header (Month Navigation & Streak Stats) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem', color: 'var(--text-primary)', margin: 0 }}>
            <TreePine size={20} color="var(--accent-primary)" />
            {calendarInfo.year}년 {monthNames[calendarInfo.month]} 성장의 숲
          </h3>
          
          {/* Month Navigation */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', background: "var(--hos-subtle)", borderRadius: '6px', padding: '2px 4px', border: "1px solid var(--panel-border)" }}>
            <button 
              onClick={handlePrevMonth}
              title="이전 달"
              aria-label="이전 달"
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '3px 5px', display: 'flex', alignItems: 'center', borderRadius: '4px' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            >
              <ChevronLeft size={16} />
            </button>
            <button 
              onClick={handleTodayMonth}
              title="이번 달로 이동"
              style={{
                background: isCurrentMonth() ? 'rgba(16, 185, 129, 0.2)' : "var(--hos-subtle)",
                border: isCurrentMonth() ? '1px solid rgba(16, 185, 129, 0.4)' : "1px solid var(--panel-border)",
                color: isCurrentMonth() ? 'var(--accent-primary)' : 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px 6px',
                fontSize: "0.875rem",
                borderRadius: '4px',
                fontWeight: 'bold'
              }}
            >
              이번달
            </button>
            <button 
              onClick={handleNextMonth}
              title="다음 달"
              aria-label="다음 달"
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '3px 5px', display: 'flex', alignItems: 'center', borderRadius: '4px' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        
        {/* Stats */}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--accent-primary)', fontSize: '0.85rem' }}>
            <Trophy size={14} /> <span style={{ fontWeight: 'bold' }}>{stats.totalTrees}</span>달성
          </div>

        </div>
      </div>
      
      {/* 2. Calendar Grid (Top-aligned, No wasted vertical space) */}
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
        {/* Day of Week Headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', width: '100%', marginBottom: '0.4rem' }}>
          {dayNames.map(day => (
            <div key={day} style={{ textAlign: 'center', fontSize: "0.875rem", color: 'var(--text-muted)' }}>
              {day}
            </div>
          ))}
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px', width: '100%' }}>
          {/* Empty cells for days before the 1st of the month */}
          {Array.from({ length: calendarInfo.firstDay }).map((_, i) => (
            <div key={`empty-${i}`} className="hos-calendar-empty" />
          ))}
          
          {/* Calendar Days */}
          {history.map((day) => {
            const totalMins = day.totalMinutes || 0;
            const h = Math.floor(totalMins / 60);
            const m = totalMins % 60;
            const timeLabel = totalMins === 0 ? '' : h > 0 ? `${h}h${m > 0 ? m + 'm' : ''}` : `${m}m`;

            // Emoji based on focus study time (6h, 7h, 8h 차등)
            let emoji = '';
            if (day.status === 'hibernation') emoji = '🌴';
            else if (day.status === 'completed') emoji = '🌲'; // 8h+ (3단계 완벽)
            else if (day.status === 'level2') emoji = '🌳';    // 7h+ (2단계 우수)
            else if (day.status === 'partial') emoji = '🌿';   // 6h+ (1단계 달성)
            else if (day.status === 'sprout') emoji = '🌱';    // 4h+ (새싹)

            return (
              <div 
                key={day.day}
                className="hos-calendar-day"
                data-status={day.status}
                data-selected={day.date === selectedDate ? "yes" : "no"}
                role="button" tabIndex={0}
                aria-label={getTooltip(day)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDateSelect && onDateSelect(day.date); } }}
                title={getTooltip(day)}
                style={{
                  minHeight: '48px',
                  backgroundColor: getColor(day.status),
                  borderRadius: '8px',
                  border: day.date === selectedDate ? '2px solid white' : (day.status === 'none' ? '1px solid rgba(255,255,255,0.05)' : 'none'),
                  boxShadow: day.date === selectedDate ? "none" : (day.status === 'completed' ? '0 0 8px rgba(16, 185, 129, 0.5)' : 'none'),
                  transition: 'all 0.2s ease',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '3px 4px',
                  position: 'relative',
                  overflow: 'hidden'
                }}
                onClick={() => onDateSelect && onDateSelect(day.date)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.zIndex = 10;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1) translateY(0)';
                  e.currentTarget.style.zIndex = 1;
                }}
              >
                {/* Date number top-left */}
                <span style={{ 
                  fontSize: "0.78rem",
                  fontWeight: 600, 
                  alignSelf: 'flex-start',
                  lineHeight: 1,
                  color: day.status === 'none' ? 'var(--text-muted)' : "var(--text-secondary)",
                  opacity: 1
                }}>
                  {day.day}
                </span>
                
                {/* Center emoji */}
                <span style={{ fontSize: '0.92rem', lineHeight: 1 }}>
                  {emoji || ' '}
                </span>

                {/* Study time bottom */}
                <span style={{
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  lineHeight: 1,
                  color: totalMins > 0 ? "var(--hos-green)" : 'transparent',
                  background: totalMins > 0 ? "var(--hos-subtle)" : 'transparent',
                  padding: totalMins > 0 ? '1px 3px' : '0',
                  borderRadius: '3px',
                  letterSpacing: '-0.02em',
                  boxShadow: totalMins > 0 ? "none" : 'none'
                }}>
                  {timeLabel || ' '}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      
      {/* 3. Compact Legend */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.65rem', padding: '0.2rem 0', fontSize: "0.875rem", color: 'var(--text-muted)', flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>🌲 8h+ (3단계 완벽)</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>🌳 7h+ (2단계 우수)</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>🌿 6h+ (1단계 달성)</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>🌱 4h+ (새싹)</span>
      </div>

      </section>
      {/* 4. Integrated Daily Log: 수면 기록 직접 기입, 성취도 & 오늘의 한줄평/일기 (자연스러운 높이 연동) */}
      <div className="glass-panel hos-life-log" style={{
        marginTop: '0.4rem',
        padding: '0.75rem 0.95rem',
        borderRadius: '10px',
        background: "var(--hos-subtle)",
        border: '1px solid rgba(139, 92, 246, 0.25)',
        boxShadow: "none",
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.5rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.45rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <h4 style={{
              fontSize: '0.88rem',
              color: "var(--hos-purple)",
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: 800
            }}>
              <Moon size={15} color="#c084fc" /> 하루 기록
            </h4>
            {selectedDate !== todayStr && (
              <span style={{
                fontSize: "0.78rem",
                color: "var(--hos-gold)",
                background: 'rgba(245, 158, 11, 0.15)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                padding: '0.1rem 0.45rem',
                borderRadius: '4px',
                fontWeight: 'bold'
              }}>
                {selectedDate < todayStr ? '과거 기록 작성 중' : '미래 일자'}
              </span>
            )}
          </div>

          <span className="hos-record-date" aria-live="polite">{selectedDate}{selectedDate === todayStr ? ' · 오늘' : ''}</span>
        </div>

        <div className="hos-sleep-line hos-sleep-v133">
          <strong>🛌 수면</strong>
          <label>취침 <input type="time" value={dailyLog?.bedTime || ''} onChange={e=>handleSleepTimeChange('bedTime',e.target.value)}/><small>{sleepDur ? changeDayBy(selectedDate,(dailyLog?.bedDateType || inferBedDateType(dailyLog?.bedTime,dailyLog?.wakeTime))==='prev'?-1:0).slice(5).replace('-','.') : '날짜 자동'}</small></label>
          <span aria-hidden="true">~</span>
          <label>기상 <input type="time" value={dailyLog?.wakeTime || ''} onChange={e=>handleSleepTimeChange('wakeTime',e.target.value)}/><small>{selectedDate.slice(5).replace('-','.')}</small></label>
          {sleepDur && <strong className="hos-sleep-total">{sleepDur.hours}시간 {sleepDur.mins}분</strong>}
          <details className="hos-sleep-options"><summary aria-label="수면 날짜 직접 수정">⋮</summary><div>
            <button type="button" onClick={()=>setDailyLog(storage.saveDailyLog(selectedDate,{bedDateType:inferBedDateType(dailyLog?.bedTime,dailyLog?.wakeTime)}))}>날짜 자동</button>
            {['prev','same'].map(type=><button key={type} type="button" disabled={!calculateSleepDuration(dailyLog?.bedTime,dailyLog?.wakeTime,type)} onClick={()=>setDailyLog(storage.saveDailyLog(selectedDate,{bedDateType:type}))}>{type==='prev'?'전날 취침':'당일 취침'}</button>)}
            <button type="button" onClick={()=>setDailyLog(storage.saveDailyLog(selectedDate,{bedTime:'',wakeTime:'',bedDateType:null}))}>초기화</button>
          </div></details>
          {dailyLog?.bedTime && dailyLog?.wakeTime && !sleepDur && <small role="alert">취침·기상 시각을 확인하세요.</small>}
        </div>

        {/* 오늘의 성취도 (상 / 중 / 하 3단계 버튼) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: "0.875rem", color: "var(--text-primary)", fontWeight: 'bold' }}>
              ⭐ {selectedDate === todayStr ? '오늘의 공부 성취도' : `${selectedDate} 공부 성취도`}
            </span>
            <span style={{ fontSize: "0.78rem", color: 'var(--text-muted)' }}>

            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => handleSelectSatisfaction('high')}
              style={{
                padding: '0.45rem 0.3rem',
                borderRadius: '7px',
                border: dailyLog?.satisfaction === 'high' ? '1.5px solid #f97316' : "1px solid var(--panel-border)",
                background: dailyLog?.satisfaction === 'high' ? 'rgba(249, 115, 22, 0.25)' : "var(--hos-subtle)",
                color: dailyLog?.satisfaction === 'high' ? "var(--hos-orange)" : 'var(--text-muted)',
                fontWeight: dailyLog?.satisfaction === 'high' ? 'bold' : 'normal',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.15rem',
                boxShadow: dailyLog?.satisfaction === 'high' ? "none" : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <span style={{ fontSize: '1rem' }}>🔥</span>
              <span style={{ fontSize: "0.875rem" }}>상 (대만족)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSatisfaction('mid')}
              style={{
                padding: '0.45rem 0.3rem',
                borderRadius: '7px',
                border: dailyLog?.satisfaction === 'mid' ? '1.5px solid #10b981' : "1px solid var(--panel-border)",
                background: dailyLog?.satisfaction === 'mid' ? 'rgba(16, 185, 129, 0.25)' : "var(--hos-subtle)",
                color: dailyLog?.satisfaction === 'mid' ? "var(--hos-green)" : 'var(--text-muted)',
                fontWeight: dailyLog?.satisfaction === 'mid' ? 'bold' : 'normal',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.15rem',
                boxShadow: dailyLog?.satisfaction === 'mid' ? "none" : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <span style={{ fontSize: '1rem' }}>🌿</span>
              <span style={{ fontSize: "0.875rem" }}>중 (적당함)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSatisfaction('low')}
              style={{
                padding: '0.45rem 0.3rem',
                borderRadius: '7px',
                border: dailyLog?.satisfaction === 'low' ? '1.5px solid #64748b' : "1px solid var(--panel-border)",
                background: dailyLog?.satisfaction === 'low' ? 'rgba(100, 116, 139, 0.3)' : "var(--hos-subtle)",
                color: dailyLog?.satisfaction === 'low' ? "var(--text-primary)" : 'var(--text-muted)',
                fontWeight: dailyLog?.satisfaction === 'low' ? 'bold' : 'normal',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.15rem',
                boxShadow: dailyLog?.satisfaction === 'low' ? "none" : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <span style={{ fontSize: '1rem' }}>🌱</span>
              <span style={{ fontSize: "0.875rem" }}>하 (아쉬움)</span>
            </button>
          </div>
        </div>

        <section className="hos-diary-v132">
          <div className="hos-diary-heading"><strong><Clock size={15}/> 한 줄 기록</strong><span>{entries.length}건 · 시각 자동 저장</span></div>
          <form className="hos-diary-quick" onSubmit={handleAddQuickDiaryLine}>
            <input aria-label="한 줄 기록" value={quickDiaryLine} onChange={e=>setQuickDiaryLine(e.target.value)} placeholder="지금의 생각이나 상태를 기록하세요"/>
            <button className="btn btn-primary" disabled={!quickDiaryLine.trim()} type="submit">추가</button>
          </form>
          {quickSavedTime && <small role="status">{quickSavedTime} 기록 저장됨</small>}
          <div className="hos-diary-events" aria-label="시간순 기록">
            {entries.length===0 && <span className="hos-diary-empty">아직 한 줄 기록이 없습니다.</span>}
            {entries.map(entry=><div className="hos-diary-entry" key={entry.id}>
              <time>{entry.time || '시각 미상'}</time>
              {editingEntry===entry.id ? <div className="hos-diary-edit"><textarea aria-label="기록 수정" value={entryDraft} onChange={e=>setEntryDraft(e.target.value)}/><button className="btn btn-primary" disabled={!entryDraft.trim()} onClick={()=>{const parts=diaryParts(storage.getDailyLogByDate(selectedDate));setDailyLog(storage.saveDailyLog(selectedDate,diaryPayload(parts.reflection,updateDiaryEntry(parts.entries,entry.id,entryDraft.trim(),new Date().toISOString()))));setEditingEntry(null);}}>저장</button><button className="btn btn-secondary" onClick={()=>setEditingEntry(null)}>취소</button></div> : <><span>{entry.text}{entry.updatedAt && <small> (수정됨)</small>}</span><details className="hos-diary-menu"><summary aria-label="기록 관리">⋮</summary><div><button className="btn btn-secondary" onClick={()=>{setEditingEntry(entry.id);setEntryDraft(entry.text);}}>수정</button><button className="btn btn-secondary" onClick={()=>{if(!window.confirm('이 한 줄 기록을 삭제할까요?'))return;const parts=diaryParts(storage.getDailyLogByDate(selectedDate));setDailyLog(storage.saveDailyLog(selectedDate,diaryPayload(parts.reflection,parts.entries.filter(e=>e.id!==entry.id))));}}>삭제</button></div></details></>}
            </div>)}
          </div>
          <div className="hos-diary-heading hos-reflection-heading"><strong><Edit3 size={15}/> 하루 마무리 회고</strong><span>{dirtyReflection.current?'저장 전':''}</span></div>
          <textarea ref={diaryInputRef} aria-label="하루 마무리 회고" rows={3} value={diaryText} onChange={e=>handleDiaryChange(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();handleManualSaveDiary();}}} placeholder="오늘 하루를 자유롭게 돌아보세요."/>
          <div className="hos-diary-footer"><small>{diarySavedStatus?'저장됨':'Ctrl+Enter 또는 저장'}</small><button className="btn btn-primary" onClick={handleManualSaveDiary}><Save size={14}/> 회고 저장</button></div>
        </section>
      </div>
    </div>
  );
}
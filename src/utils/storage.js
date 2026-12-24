import { undoFinanceFocus, FINANCE_KEY, financeBackup, isPatternReviewSubject, isPatternReviewLecture, readFinance, validFinanceBackup } from './financeReview.mjs';
import { inferBedDateType } from './time-model.mjs';
import { DAILY_LOG_EVENT, RECOVERY_RECORD_EVENT } from './recovery.mjs';
import { RECOVERY_KEY, RECOVERY_SETTINGS_EVENT } from './recoveryStorage.mjs';
import { recoveryBackup, restoreRecoveryBackup, validRecoveryBackup } from './recoveryBackup.mjs';
import { diaryParts, diaryPayload } from './diary-model.mjs';
import appUsage from '../../docs/app-usage-for-coaches.json' with { type:'json' };
export const CHRISTMAS_VACATION_DATE = '2026-12-25';
export const CHRISTMAS_VACATION_ID = 'christmas-2026';
const christmasVacationDates = ['2026-12-24', CHRISTMAS_VACATION_DATE];
const anniversaryReservationPrefix = 'vac_anniversary_';
const coversVacationDate = (vacation, date) => date >= vacation.startDate && date <= vacation.endDate;
const isAnniversaryReservation = entry => entry.specialVacation === CHRISTMAS_VACATION_ID &&
  entry.id?.startsWith(anniversaryReservationPrefix) && Array.isArray(entry.reviewMoves);
function financeCompletion(round, review, localDate) {
  if (!round?.completedAt) return {};
  const completedDate = localDate(new Date(round.completedAt));
  const scheduledDate = review.scheduledDate || review.targetDate;
  const delayedDays = scheduledDate ? Math.max(0, Math.round((Date.parse(completedDate) - Date.parse(scheduledDate)) / 86400000)) : 0;
  return {isCompleted:true, isSkipped:false, skippedAt:null, markedOnly:false,
    completedAt:round.completedAt, completedDate, scheduledDate, isDelayed:delayedDays > 0, delayedDays};
}

const STORAGE_KEYS = {
  QUESTS: 'human_os_quests_v1',
  DIARY: 'human_os_diary_v1',
  SETTINGS: 'human_os_settings',
  POMODORO: 'human_os_pomodoro_v1',
  USER_PROFILE: 'human_os_profile_v1',
  LECTURES: 'human_os_lectures_v1',
  VACATIONS: 'human_os_vacations_v1',
  STUDY_SESSIONS: 'human_os_study_sessions_v1',
  SUBJECTS: 'human_os_subjects_v1',
  SUBJECT_ORDER: 'human_os_subject_order_v1',
  SUBJECT_COLORS: 'human_os_subject_colors_v1',
  SUBJECT_REGISTRATIONS: 'human_os_subject_registrations_v1',
  DDAYS: 'human_os_ddays_v1',
  MEALS: 'human_os_meals_v1',
  DAILY_LOGS: 'human_os_daily_logs_v1',
  SUPPLEMENTARY_SLOTS: 'human_os_supplementary_slots_v1'
};

export function calculateSleepDuration(bedTime, wakeTime, bedDateType = null) {
  if (!bedTime || !wakeTime) return null;
  const bParts = bedTime.split(':').map(Number);
  const wParts = wakeTime.split(':').map(Number);
  if (bParts.length < 2 || wParts.length < 2) return null;
  const [bH, bM] = bParts;
  const [wH, wM] = wParts;
  if (![bH,bM,wH,wM].every(Number.isInteger) || bH<0 || bH>23 || wH<0 || wH>23 || bM<0 || bM>59 || wM<0 || wM>59) return null;

  let bedMinutes = bH * 60 + bM;
  let wakeMinutes = wH * 60 + wM;

  if (bedDateType === 'prev') {
    // 전날 취침: 기상 시각에 24시간(1440분) 더함
    wakeMinutes += 24 * 60;
  } else if (bedDateType === 'same') {
    if (wakeMinutes <= bedMinutes) return null;
  } else {
    // 자동 판별 (자정 넘김)
    if (wakeMinutes === bedMinutes) return null;
    if (wakeMinutes < bedMinutes) {
      wakeMinutes += 24 * 60;
    }
  }
  const diffMinutes = wakeMinutes - bedMinutes;
  if (diffMinutes <= 0 || diffMinutes > 1440) return null;
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  return { hours, mins, totalMinutes: diffMinutes };
}

// --- Ebbinghaus 14-Day Achievement & Score System (100-Point System) ---
export const EBBINGHAUS_14_SCORES = {
  1: { high: 15, mid: 10, low: 5 },
  4: { high: 20, mid: 13, low: 6 },
  7: { high: 30, mid: 20, low: 10 },
  14: { high: 35, mid: 20, low: 10 }
};

export function normalizeAchievement(val) {
  if (!val) return 'mid';
  if (val === 'high' || val === 'mid' || val === 'low') return val;
  if (val === 'easy') return 'high';
  if (val === 'normal') return 'mid';
  if (val === 'hard') return 'low';
  return 'mid';
}

export function calculateLecture14Score(lec) {
  if (!lec || lec.scoringEnabled !== true || !Array.isArray(lec.reviews)) return null;
  const rev1 = lec.reviews.find(r => Number(r.dayOffset) === 1 && r.isCompleted);
  const rev4 = lec.reviews.find(r => Number(r.dayOffset) === 4 && (r.isCompleted || r.isSkipped));
  const rev7 = lec.reviews.find(r => Number(r.dayOffset) === 7 && (r.isCompleted || r.isSkipped));
  const rev14 = lec.reviews.find(r => Number(r.dayOffset) === 14 && (r.isCompleted || r.isSkipped));

  // 1일차(완료 필수) 및 4, 7, 14일차(완료 또는 스킵)가 모두 처리되어야 100점 만점 score14 계산
  if (!rev1 || !rev4 || !rev7 || !rev14) return null;

  const getEntryScore = (rev, offset, defaultVal) => {
    if (rev.isSkipped && !rev.isCompleted) {
      return { achievement: 'skipped', score: 0, skipped: true };
    }
    const ach = normalizeAchievement(rev.achievement || rev.difficulty);
    const sc = Number(EBBINGHAUS_14_SCORES[offset]?.[ach] ?? defaultVal) || 0;
    return { achievement: ach, score: sc, skipped: false };
  };

  const r1 = getEntryScore(rev1, 1, 10);
  const r4 = getEntryScore(rev4, 4, 13);
  const r7 = getEntryScore(rev7, 7, 20);
  const r14 = getEntryScore(rev14, 14, 20);

  const totalScore = (r1.score || 0) + (r4.score || 0) + (r7.score || 0) + (r14.score || 0);

  let verdict = 'pass';
  if (totalScore < 70) {
    verdict = 'required'; // 70점 미만: 🔴 재복습 필수
  } else if (totalScore < 80) {
    verdict = 'recommend'; // 70점 ~ 79점: 🟡 재복습 권장
  } else {
    verdict = 'pass'; // 80점 이상: 🟢 통과 (30일차 최종 인출 진행)
  }

  return {
    score14: Number.isFinite(totalScore) ? totalScore : 0,
    verdict,
    breakdown: {
      1: { achievement: r1.achievement, score: r1.score, maxScore: 15, skipped: r1.skipped },
      4: { achievement: r4.achievement, score: r4.score, maxScore: 20, skipped: r4.skipped },
      7: { achievement: r7.achievement, score: r7.score, maxScore: 30, skipped: r7.skipped },
      14: { achievement: r14.achievement, score: r14.score, maxScore: 35, skipped: r14.skipped }
    }
  };
}

function safeParse(str, fallback = {}) {
  try {
    if (!str) return fallback;
    if (typeof str === 'object') return str;
    // 혹시 오염된 데이터가 들어와 있으면 리턴
    if (str === '[object Object]') return fallback;
    return JSON.parse(str);
  } catch (e) {
    console.error("JSON parse error:", e);
    return fallback;
  }
}

// Initial Quest Template (Phase 1)
const INITIAL_QUESTS = [
  {
    id: 'q1',
    title: '환경 정돈: 책상 위 슥 닦기',
    description: '공부할 자리를 물티슈로 한 번 닦아주세요. 10초면 충분합니다.',
    type: 'main',
    isCompleted: false,
    skippedReason: null
  },
  {
    id: 'q2',
    title: '수분 & 산소: 물 한 잔 마시고 심호흡 3번',
    description: '뇌의 엔진을 켜기 위해 산소와 수분을 공급해줍니다. 기지개도 켜보세요.',
    type: 'main',
    isCompleted: false,
    skippedReason: null
  },
  {
    id: 'q3',
    title: '행동 개시: 5분 타이머 맞추기',
    description: '휴대폰 타이머 5분만 맞춰보세요. 5분 뒤에 바로 꺼도 누른 것 자체가 성공입니다.',
    type: 'main',
    isCompleted: false,
    skippedReason: null
  },
  {
    id: 'q4',
    title: '가벼운 환기: 방 창문 1분 열기',
    description: '신선한 공기를 방 안에 채워주세요.',
    type: 'sub',
    isCompleted: false,
    skippedReason: null
  },
  {
    id: 'q5',
    title: '기분 전환: 거울 보고 미소 짓기',
    description: '입꼬리만 살짝 올려도 뇌는 긍정적인 신호로 착각합니다.',
    type: 'sub',
    isCompleted: false,
    skippedReason: null
  }
];

export const SUBJECT_COLORS = [
  '#38bdf8', // 0: Sky (셈회)
  '#a855f7', // 1: Purple (행소)
  '#10b981', // 2: Emerald (재무)
  '#f43f5e', // 3: Rose Red (세법학 - 식사 오렌지와 완벽 분리)
  '#06b6d4', // 4: Cyan
  '#ec4899', // 5: Pink
  '#6366f1', // 6: Indigo
  '#14b8a6', // 7: Teal
  '#84cc16', // 8: Lime
];

const isHexSubjectColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function loadSubjectColors() {
  const raw = safeParse(localStorage.getItem(STORAGE_KEYS.SUBJECT_COLORS), {});
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([name,value]) => name && isHexSubjectColor(value)));
}

export function getSubjectColor(subjectName, customSubjectsList = null) {
  const colors = loadSubjectColors();
  if (Object.hasOwn(colors, subjectName)) return colors[subjectName];
  if (!subjectName || subjectName === '기타/미지정' || subjectName === '일반') {
    return '#34d399'; // Default mint/emerald
  }
  const list = localStorage.getItem(STORAGE_KEYS.SUBJECT_ORDER) === null
    ? customSubjectsList || storage.getRegisteredSubjects() : storage.getRegisteredSubjects();
  const idx = list.indexOf(subjectName);
  if (idx !== -1) {
    return SUBJECT_COLORS[idx % SUBJECT_COLORS.length];
  }
  let hash = 0;
  for (let i = 0; i < subjectName.length; i++) {
    hash = (hash << 5) - hash + subjectName.charCodeAt(i);
  }
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
}

export const storage = {
  _dispatchSync() {
    window.dispatchEvent(new CustomEvent('cloud-sync-needed'));
  },

  // --- Quests ---
  getCustomQuests() {
    const raw = localStorage.getItem('human-os-custom-quests');
    return safeParse(raw, INITIAL_QUESTS);
  },

  saveCustomQuests(quests) {
    localStorage.setItem('human-os-custom-quests', JSON.stringify(quests));
    this._dispatchSync();
  },

  getQuestsByDate(dateStr) {
    const rawData = localStorage.getItem(STORAGE_KEYS.QUESTS);
    const data = safeParse(rawData, {});
    
    // Default to today if not provided
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    
    if (!data[dateStr]) {
      // Clone from Custom Quests instead of INITIAL_QUESTS
      data[dateStr] = safeParse(JSON.stringify(this.getCustomQuests()), []);
      localStorage.setItem(STORAGE_KEYS.QUESTS, JSON.stringify(data));
    } else {
      // Legacy Support: Pad if only 3 quests exist
      if (data[dateStr].length === 3) {
        const custom = this.getCustomQuests();
        data[dateStr].push(custom[3]);
        data[dateStr].push(custom[4]);
        localStorage.setItem(STORAGE_KEYS.QUESTS, JSON.stringify(data));
      }
    }
    
    return data[dateStr];
  },
  
  saveQuestsByDate(dateStr, quests) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const rawData = localStorage.getItem(STORAGE_KEYS.QUESTS);
    let data = safeParse(rawData, {});
    
    data[dateStr] = quests;
    localStorage.setItem(STORAGE_KEYS.QUESTS, JSON.stringify(data));
    this._dispatchSync();
  },
  
  // Get history for the Pixel Map (4h: sprout, 6h: partial, 8h: completed)
  getQuestHistory(days = 30) {
    const pomoRaw = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(pomoRaw, {});
    
    const history = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      
      const pomo = pomoData[dateStr] || { totalMinutes: 0 };
      const totalMins = pomo.totalMinutes || 0;
      const isVac = this.isLegacyRestDay(dateStr);
      
      let status = 'none';
      if (totalMins >= 480) {
        status = 'completed'; // 8h+ (울창)
      } else if (totalMins >= 360) {
        status = 'partial'; // 6h+ (성장)
      } else if (totalMins >= 240) {
        status = 'sprout'; // 4h+ (새싹)
      } else if (isVac) {
        status = 'hibernation';
      }
      
      history.push({ date: dateStr, status, totalMinutes: totalMins });
    }
    
    return history;
  },

  getMonthlyHistory(year, month) {
    const pomoRaw = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(pomoRaw, {});
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const history = [];
    
    for (let day = 1; day <= daysInMonth; day++) {
      const monthStr = String(month + 1).padStart(2, '0');
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${year}-${monthStr}-${dayStr}`;
      
      const pomo = pomoData[dateStr] || { count: 0, totalMinutes: 0, timestamps: [] };
      const totalMins = pomo.totalMinutes || 0;
      const isVac = this.isLegacyRestDay(dateStr);
      
      let status = 'none';
      if (totalMins >= 480) {
        status = 'completed'; // 8h+ (3단계 울창 🌲)
      } else if (totalMins >= 420) {
        status = 'level2'; // 7h+ (2단계 도약 🌳)
      } else if (totalMins >= 360) {
        status = 'partial'; // 6h+ (1단계 성장 🌿)
      } else if (totalMins >= 240) {
        status = 'sprout'; // 4h+ (새싹 🌱)
      } else if (isVac) {
        status = 'hibernation';
      }
      
      history.push({
        date: dateStr, 
        day, 
        status,
        totalMinutes: totalMins
      });
    }
    
    return history;
  },

  // --- Diary ---
  getDiary() {
    const raw = localStorage.getItem(STORAGE_KEYS.DIARY);
    return safeParse(raw, []);
  },

  getDiaryByDate(dateStr) {
    const allEntries = this.getDiary();
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    return allEntries.filter(e => e.dateStr === dateStr || (e.date && e.date.startsWith(dateStr)));
  },
  
  addDiaryEntry(dateStr, entry) {
    const current = this.getDiary();
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const newEntry = {
      id: Date.now().toString(),
      dateStr: dateStr,
      timestamp: new Date().toISOString(),
      ...entry
    };
    localStorage.setItem(STORAGE_KEYS.DIARY, JSON.stringify([newEntry, ...current]));
    this._dispatchSync();
    return newEntry;
  },



  // --- Pomodoro ---
  getPomodoroByDate(dateStr) {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    return data[dateStr] || { count: 0, totalMinutes: 0 };
  },

  addPomodoroByDate(dateStr, activityType = 'review') {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    
    if (!data[dateStr]) {
      data[dateStr] = { count: 0, totalMinutes: 0, timestamps: [] };
    }
    
    if (!data[dateStr].timestamps) {
      data[dateStr].timestamps = [];
    }
    
    data[dateStr].count += 1;
    data[dateStr].totalMinutes += 25; // 1 Pomodoro = 25 mins
    data[dateStr].timestamps.push({ time: new Date().toISOString(), minutes: 25, activityType: activityType || 'review' });
    
    localStorage.setItem(STORAGE_KEYS.POMODORO, JSON.stringify(data));
    
    // 뽀모도로 완료 시 25 XP 지급
    this.addXP(25);
    
    this._dispatchSync();
    return data[dateStr];
  },

  removePomodoro(dateStr, timestampIndex) {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    if (!data[dateStr] || !data[dateStr].timestamps || data[dateStr].timestamps.length <= timestampIndex) return false;
    
    const target = data[dateStr].timestamps[timestampIndex];
    if (target?.financeSession) return this.deletePomodoroTimestamp(dateStr, timestampIndex);
    const minutes = typeof target === 'string' ? 25 : (target.minutes || 25);
    let countToRemove = 0;
    if (minutes >= 15) {
      countToRemove = Math.max(1, Math.round(minutes / 25));
    }

    data[dateStr].timestamps.splice(timestampIndex, 1);
    data[dateStr].count = Math.max(0, data[dateStr].count - countToRemove);
    data[dateStr].totalMinutes = Math.max(0, data[dateStr].totalMinutes - minutes);
    
    localStorage.setItem(STORAGE_KEYS.POMODORO, JSON.stringify(data));
    
    // Deduct XP
    this.addXP(-minutes);
    
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent(RECOVERY_RECORD_EVENT));
    return data[dateStr];
  },

  addCustomPomodoro(dateStr, timeStr, minutes = 25, startTimeStr = null, subject = null, activityType = 'review', endReason = null, financeSession = null, focusSegmentId = null) {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    
    if (!data[dateStr]) {
      data[dateStr] = { count: 0, totalMinutes: 0, timestamps: [] };
    }
    if (!data[dateStr].timestamps) {
      data[dateStr].timestamps = [];
    }

    const fullTimeStr = `${dateStr}T${timeStr}:00`;

    // Deduplication safety check: Prevent logging duplicate session at the exact same minute
    const isDuplicate = data[dateStr].timestamps.some(ts => {
      if (focusSegmentId || ts?.focusSegmentId) return !!focusSegmentId && ts?.focusSegmentId === focusSegmentId;
      const tsTime = typeof ts === 'string' ? ts : (ts.time || '');
      const tsMins = typeof ts === 'object' && ts.minutes ? ts.minutes : 25;
      if (financeSession?.sessionId || ts?.financeSession?.sessionId) return !!financeSession?.sessionId && ts?.financeSession?.sessionId === financeSession.sessionId;
      return tsTime === fullTimeStr && tsMins === minutes;
    });

    if (isDuplicate) {
      console.warn("Prevented duplicate pomodoro logging for:", fullTimeStr);
      return data[dateStr];
    }
    
    // Create Date object assuming local time
    const [hours, minutesVal] = timeStr.split(':');
    const d = new Date(dateStr);
    d.setHours(parseInt(hours, 10), parseInt(minutesVal, 10), 0, 0);

    // Calculate start time if not provided
    let calculatedStart = startTimeStr;
    if (!calculatedStart) {
      const endTotalMins = parseInt(hours, 10) * 60 + parseInt(minutesVal, 10);
      const startTotalMins = (endTotalMins - minutes + 1440) % 1440;
      const startH = Math.floor(startTotalMins / 60);
      const startM = startTotalMins % 60;
      calculatedStart = `${startH.toString().padStart(2, '0')}:${startM.toString().padStart(2, '0')}`;
    }
    
    let countToAdd = 0;
    if (minutes >= 15) {
      countToAdd = Math.max(1, Math.round(minutes / 25));
    }
    data[dateStr].count += countToAdd;
    data[dateStr].totalMinutes += minutes;
    data[dateStr].timestamps.push({
      ...(financeSession?.cycle ? {financeSession} : {}),
      ...(focusSegmentId ? {focusSegmentId} : {}),
      time: fullTimeStr,
      minutes: minutes,
      startTime: calculatedStart,
      endTime: timeStr,
      subject: subject || null,
      activityType: activityType || 'review',
      endReason: endReason || (minutes >= 25 ? 'completed' : 'completed_early')
    });
    
    // Sort timestamps chronologically
    data[dateStr].timestamps.sort((a, b) => {
      const timeA = typeof a === 'string' ? a : (a.time || '');
      const timeB = typeof b === 'string' ? b : (b.time || '');
      return new Date(timeA) - new Date(timeB);
    });
    
    localStorage.setItem(STORAGE_KEYS.POMODORO, JSON.stringify(data));
    this.addXP(minutes);

    this._dispatchSync();
    window.dispatchEvent(new CustomEvent(RECOVERY_RECORD_EVENT, {
      detail: { kind: 'study', date: dateStr, endTime: timeStr, minutes, subject, activityType: activityType || 'review' }
    }));
    
    return data[dateStr];
  },

  addCustomPomodoroWithMinutes(dateStr, timeStr, minutes, startTimeStr = null, subject = null, activityType = 'review', endReason = null, financeSession = null, focusSegmentId = null) {
    return this.addCustomPomodoro(dateStr, timeStr, minutes, startTimeStr, subject, activityType, endReason, financeSession, focusSegmentId);
  },

  getActivityStats(dateStr) {
    const data = this.getPomodoroByDate(dateStr);
    let lectureMins = 0;
    let reviewMins = 0;
    if (data && Array.isArray(data.timestamps)) {
      data.timestamps.forEach(ts => {
        const mins = (typeof ts === 'object' && ts.minutes) ? Number(ts.minutes) : 25;
        const type = (typeof ts === 'object' && ts.activityType) ? ts.activityType : 'review';
        if (type === 'lecture') {
          lectureMins += mins;
        } else {
          reviewMins += mins;
        }
      });
    }
    return {
      lectureMins,
      reviewMins,
      totalMins: data?.totalMinutes || (lectureMins + reviewMins)
    };
  },

  financeCycleEntries(lectureId, reviewId, cycle) {
    if (!cycle) return [];
    const entries = [];
    const data = safeParse(localStorage.getItem(STORAGE_KEYS.POMODORO), {});
    for (const [date, day] of Object.entries(data)) {
      for (let i = (day.timestamps?.length || 0) - 1; i >= 0; i--) {
        const link = day.timestamps[i]?.financeSession;
        if (link?.cycle === cycle && link.lectureId === lectureId && link.reviewId === reviewId)
          entries.push({date,index:i});
      }
    }
    return entries;
  },

  deleteFinanceCycle(lectureId, reviewId, cycle) {
    // Descending indices keep earlier timestamps valid after each splice.
    for (const {date,index} of this.financeCycleEntries(lectureId,reviewId,cycle))
      this.deletePomodoroTimestamp(date,index);
  },

  clearStudyDay(dateStr) {
    const data = safeParse(localStorage.getItem(STORAGE_KEYS.POMODORO), {});
    const original = data[dateStr];
    for (const row of original?.timestamps || []) undoFinanceFocus(row?.financeSession);
    delete data[dateStr];
    localStorage.setItem(STORAGE_KEYS.POMODORO, JSON.stringify(data));
    const sessions = safeParse(localStorage.getItem(STORAGE_KEYS.STUDY_SESSIONS), {});
    if (Array.isArray(sessions[dateStr])) {
      sessions[dateStr] = sessions[dateStr].filter(row => row.type !== 'focus' && row.type !== 'pause');
      if (!sessions[dateStr].length) delete sessions[dateStr];
      localStorage.setItem(STORAGE_KEYS.STUDY_SESSIONS, JSON.stringify(sessions));
    }
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent(RECOVERY_RECORD_EVENT));
  },

  deletePomodoroTimestamp(dateStr, index) {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});

    if (!data[dateStr] || !data[dateStr].timestamps || !data[dateStr].timestamps[index]) {
      return null;
    }

    const removedItem = data[dateStr].timestamps.splice(index, 1)[0];
    const minutesToRemove = typeof removedItem === 'object' && removedItem.minutes ? removedItem.minutes : 25;
    
    let countToRemove = 0;
    if (minutesToRemove >= 15) {
      countToRemove = Math.max(1, Math.round(minutesToRemove / 25));
    }

    data[dateStr].totalMinutes = Math.max(0, (data[dateStr].totalMinutes || 0) - minutesToRemove);
    data[dateStr].count = Math.max(0, (data[dateStr].count || 0) - countToRemove);

    localStorage.setItem(STORAGE_KEYS.POMODORO, JSON.stringify(data));

    undoFinanceFocus(removedItem.financeSession);
    // Revert XP
    this.addXP(-minutesToRemove);

    // Remove matching session log if present
    const rawSessions = localStorage.getItem(STORAGE_KEYS.STUDY_SESSIONS);
    const studySessions = safeParse(rawSessions, {});
    if (studySessions[dateStr] && Array.isArray(studySessions[dateStr])) {
      const id = removedItem.financeSession?.sessionId || removedItem.focusSegmentId;
      const matches = studySessions[dateStr].map((session, index) => ({session,index})).filter(({session}) => {
        if (session.type !== 'focus') return false;
        if (id) return session.financeSessionId === id || session.focusSegmentId === id;
        return typeof removedItem === 'object' && !session.financeSessionId && !session.focusSegmentId &&
          session.startTime === removedItem.startTime && session.endTime === removedItem.endTime &&
          session.subject === removedItem.subject && session.activityType === removedItem.activityType;
      });
      if (matches.length === 1) {
        studySessions[dateStr].splice(matches[0].index, 1);
        localStorage.setItem(STORAGE_KEYS.STUDY_SESSIONS, JSON.stringify(studySessions));
      }
    }

    this._dispatchSync();
    window.dispatchEvent(new CustomEvent(RECOVERY_RECORD_EVENT));
    return data[dateStr];
  },

  getPomodoroTimeDistribution(days = 30) {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    
    // Create buckets for 0-23 hours
    const distribution = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i}시`,
      minutes: 0
    }));

    const now = new Date();
    
    Object.keys(data).forEach(dateStr => {
       const entryDate = new Date(dateStr);
       const diffTime = Math.abs(now - entryDate);
       const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
       
       if (diffDays <= days && data[dateStr].timestamps) {
         data[dateStr].timestamps.forEach(ts => {
           const timeStr = typeof ts === 'string' ? ts : (ts.time || new Date().toISOString());
           const mins = typeof ts === 'object' && ts.minutes ? ts.minutes : 25;
           const hour = new Date(timeStr).getHours();
           if (hour >= 0 && hour < 24) {
             distribution[hour].minutes += mins;
           }
         });
       }
    });

    return distribution;
  },

  getTimeSlotSummary(days = 30) {
    const distribution = this.getPomodoroTimeDistribution(days);
    
    // 3시간 간격 8개 시간대
    const slotDefs = [
      { id: 'midnight',    label: '심야 (00~03시)',   icon: '🌌', start: 0,  end: 3 },
      { id: 'dawn',        label: '새벽 (03~06시)',   icon: '🌠', start: 3,  end: 6 },
      { id: 'earlyMorn',   label: '아침 (06~09시)',   icon: '🌅', start: 6,  end: 9 },
      { id: 'morning',     label: '오전 (09~12시)',   icon: '☀️', start: 9,  end: 12 },
      { id: 'earlyAftn',   label: '이른오후 (12~15시)', icon: '🍽️', start: 12, end: 15 },
      { id: 'afternoon',   label: '오후 (15~18시)',   icon: '📚', start: 15, end: 18 },
      { id: 'evening',     label: '저녁 (18~21시)',   icon: '🌙', start: 18, end: 21 },
      { id: 'night',       label: '밤 (21~24시)',     icon: '🌃', start: 21, end: 24 },
    ];

    let total = 0;
    const slots = slotDefs.map(def => {
      let mins = 0;
      for (let h = def.start; h < def.end; h++) {
        mins += distribution[h].minutes;
      }
      total += mins;
      return { ...def, minutes: mins };
    });

    // Calculate percentages after total is known
    slots.forEach(slot => {
      slot.percent = total > 0 ? Math.round((slot.minutes / total) * 100) : 0;
    });

    // Find golden time (highest minutes)
    const topSlot = [...slots].sort((a, b) => b.minutes - a.minutes)[0];

    return { totalMinutes: total, slots, topSlot };
  },

  getWeeklyPomodoroStats() {
    const rawData = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const data = safeParse(rawData, {});
    
    // Get Monday to Sunday of the current week
    const now = new Date();
    const dayOfWeek = now.getDay() || 7; // 1=Mon, 7=Sun
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek + 1);
    
    let weeklyCount = 0;
    let weeklyMinutes = 0;
    const weekData = [];
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      
      const dayData = data[dateStr] || { count: 0, totalMinutes: 0, timestamps: [] };
      const validCount = (dayData.timestamps || []).filter(ts => (typeof ts === 'string' ? 25 : (ts.minutes || 25)) >= 15).length;
      weeklyCount += validCount;
      weeklyMinutes += dayData.totalMinutes;
      weekData.push({ date: dateStr, ...dayData, count: validCount });
    }
    
    return { weeklyCount, weeklyMinutes, weekData };
  },

  // --- Data Backup & Stats ---
  getAllData() {
    // Normalise vacations to ensure date, reservedAt, countsTowardQuota explicitly exist
    const rawVacations = safeParse(localStorage.getItem(STORAGE_KEYS.VACATIONS), []);
    const normalisedVacations = rawVacations.map(vac => ({
      ...vac,
      date: vac.date || vac.startDate,
      reservedAt: vac.reservedAt || vac.appliedAt || null,
      countsTowardQuota: vac.countsTowardQuota === true,
      isEmergency: vac.isEmergency === true
    }));

    // Normalise dailyLogs to ensure defenseStatus explicitly exists
    const rawLogs = safeParse(localStorage.getItem(STORAGE_KEYS.DAILY_LOGS), {});
    const normalisedLogs = {};
    for (const [dateKey, log] of Object.entries(rawLogs)) {
      normalisedLogs[dateKey] = {
        ...log,
        defenseStatus: log.defenseStatus || 'none'
      };
    }

    const recoverySupport = recoveryBackup();
    return {
      quests: localStorage.getItem(STORAGE_KEYS.QUESTS),
      customQuests: localStorage.getItem('human-os-custom-quests'),
      pomodoro: localStorage.getItem(STORAGE_KEYS.POMODORO),
      diary: localStorage.getItem(STORAGE_KEYS.DIARY),
      lectures: JSON.stringify(this.getLectures()),
      ...(localStorage.getItem(FINANCE_KEY) === null ? {} : {financeReviews: financeBackup()}),
      ...(recoverySupport ? { recoverySupport } : {}),
      scoringEnabledAt: this.getScoringEnabledAt(),
      subjectRegistrations: this.getSubjectRegistrations(),
      vacations: JSON.stringify(normalisedVacations),
      studySessions: localStorage.getItem(STORAGE_KEYS.STUDY_SESSIONS),
      subjects: localStorage.getItem(STORAGE_KEYS.SUBJECTS),
      subjectOrder: safeParse(localStorage.getItem(STORAGE_KEYS.SUBJECT_ORDER), null),
      subjectColors: this.getSubjectColors(),
      ddays: localStorage.getItem(STORAGE_KEYS.DDAYS),
      selectedSubject: localStorage.getItem('human_os_selected_subject_v1'),
      meals: localStorage.getItem(STORAGE_KEYS.MEALS),
      dailyLogs: JSON.stringify(normalisedLogs),
      supplementarySlots: localStorage.getItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS),
      theme: localStorage.getItem('humanos_ui_theme_v12') || localStorage.getItem('dairy_theme'),
      profile: localStorage.getItem(STORAGE_KEYS.USER_PROFILE),
      analysisContext: {
        officialReleaseDate: '2026-12-14',
        timeZone: 'Asia/Seoul',
        appUsage,
        note: 'HUMAN-OS 정식 운영 배포일은 한국 시간 기준 2026-12-14입니다. 분석 기간 또는 비교 기간이 이 날짜를 걸치면 배포 전과 배포일부터의 기록 범위를 구분해 해석해 주세요. 배포 전 기록도 백업에 포함되어 있으면 활용하되, 기록이 없는 날짜를 공부시간 0분으로 계산하거나 배포 전후의 차이를 곧바로 학습량 변화로 단정하지 말아 주세요.',
        ...(recoverySupport ? { recoverySupportNote: recoverySupport.analysisNote } : {}),
      },
      version: '1.5'
    };
  },

  importData(jsonData, { replace = false } = {}) {
    if (!jsonData || typeof jsonData !== 'object' || Array.isArray(jsonData)) return false;
    if (Object.hasOwn(jsonData, 'subjectColors')) {
      const colors = jsonData.subjectColors;
      if (colors !== null && (!colors || typeof colors !== 'object' || Array.isArray(colors) ||
        Object.entries(colors).some(([name,value]) => !name.trim() || !isHexSubjectColor(value)))) return false;
    }
    if (jsonData.subjectOrder != null && (!Array.isArray(jsonData.subjectOrder) ||
      jsonData.subjectOrder.some(name => typeof name !== 'string' || !name.trim()) ||
      new Set(jsonData.subjectOrder).size !== jsonData.subjectOrder.length)) return false;
    if (Object.hasOwn(jsonData, 'financeReviews') && !validFinanceBackup(jsonData.financeReviews)) return false;
    if (Object.hasOwn(jsonData, 'recoverySupport') && !validRecoveryBackup(jsonData.recoverySupport)) return false;
    const objectFields = ['quests','pomodoro','studySessions','meals','dailyLogs','profile'];
    const arrayFields = ['customQuests','diary','lectures','vacations','subjects','ddays','supplementarySlots','subjectRegistrations'];
    const valid = (v, array) => {
      if (v == null) return true;
      try { const x = typeof v === 'string' ? JSON.parse(v) : v;
        return x !== null && typeof x === 'object' && Array.isArray(x) === array;
      } catch { return false; }
    };
    if (!objectFields.every(k => valid(jsonData[k], false)) || !arrayFields.every(k => valid(jsonData[k], true))) return false;
    const keys = [FINANCE_KEY, ...Object.values(STORAGE_KEYS), 'human-os-custom-quests', 'human_os_selected_subject_v1', 'dairy_theme', 'humanos_ui_theme_v12', 'human_os_scoring_enabled_at', 'human_os_timer_state_v1', 'human_os_rest_timer_v1', 'human_os_meal_timer_v1'];
    const before = [...keys, RECOVERY_KEY].map(k => [k, localStorage.getItem(k)]);
    try {
      if (replace) {
        for (const key of keys) if (key !== STORAGE_KEYS.SETTINGS) localStorage.removeItem(key);
      }
      if (Object.hasOwn(jsonData, 'recoverySupport')) restoreRecoveryBackup(jsonData.recoverySupport, replace);
      const result = this._importDataUnchecked({ ...jsonData });
      if (Object.hasOwn(jsonData, 'recoverySupport')) window.dispatchEvent(new Event(RECOVERY_SETTINGS_EVENT));
      return result;
    } catch (error) {
      const failed = [];
      for (const [k,v] of before) {
        try { if (localStorage.getItem(k) !== v) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k,v); } }
        catch { failed.push(k); }
      }
      if (failed.length) throw new Error('Restore rollback incomplete: ' + failed.join(', '));
      return false;
    }
  },

  _importDataUnchecked(jsonData) {
    if (!jsonData || typeof jsonData !== 'object') return false;
    
    // 파이어베이스에서 객체 형태로 직접 다운로드되었을 경우를 대비하여 stringify 처리
    const ensureString = (val) => {
      if (val === null || val === undefined) return null;
      if (typeof val === 'object') return JSON.stringify(val);
      return val;
    };

    if (Object.hasOwn(jsonData, 'financeReviews')) localStorage.setItem(FINANCE_KEY, JSON.stringify(jsonData.financeReviews));
    if (jsonData.quests) localStorage.setItem(STORAGE_KEYS.QUESTS, ensureString(jsonData.quests));
    if (jsonData.customQuests) localStorage.setItem('human-os-custom-quests', ensureString(jsonData.customQuests));
    if (jsonData.pomodoro) localStorage.setItem(STORAGE_KEYS.POMODORO, ensureString(jsonData.pomodoro));
    if (jsonData.diary) localStorage.setItem(STORAGE_KEYS.DIARY, ensureString(jsonData.diary));
    if (jsonData.lectures) {
      const parsedLecs = safeParse(ensureString(jsonData.lectures), []);
      const normalizedLecs = Array.isArray(parsedLecs) ? parsedLecs.map(lec => ({
        ...lec,
        reviews: Array.isArray(lec.reviews) ? lec.reviews.filter(rev => rev && typeof rev === "object").map(rev => ({
          ...rev,
          isSkipped: Boolean(rev.isSkipped),
          skippedAt: rev.skippedAt || null,
          markedOnly: Boolean(rev.markedOnly)
        })) : []
      })) : [];
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(normalizedLecs));
    }
    if (jsonData.vacations) localStorage.setItem(STORAGE_KEYS.VACATIONS, ensureString(jsonData.vacations));
    if (jsonData.studySessions) {
      const parsedSessions = safeParse(ensureString(jsonData.studySessions), {});
      if (parsedSessions && typeof parsedSessions === 'object') {
        Object.keys(parsedSessions).forEach(dKey => {
          if (Array.isArray(parsedSessions[dKey])) {
            parsedSessions[dKey] = parsedSessions[dKey].map(s => ({
              ...s,
              ...(s.pauseReason !== undefined ? { pauseReason: s.pauseReason } : {}),
              ...(s.restTimerMins !== undefined ? { restTimerMins: s.restTimerMins } : {})
            }));
          }
        });
      }
      localStorage.setItem(STORAGE_KEYS.STUDY_SESSIONS, JSON.stringify(parsedSessions));
    }
    if (jsonData.subjects) localStorage.setItem(STORAGE_KEYS.SUBJECTS, ensureString(jsonData.subjects));
    if (Object.hasOwn(jsonData, 'subjectOrder')) {
      if (jsonData.subjectOrder === null) localStorage.removeItem(STORAGE_KEYS.SUBJECT_ORDER);
      else localStorage.setItem(STORAGE_KEYS.SUBJECT_ORDER, JSON.stringify(jsonData.subjectOrder));
    }
    if (Object.hasOwn(jsonData, 'subjectColors')) {
      localStorage.setItem(STORAGE_KEYS.SUBJECT_COLORS, JSON.stringify(jsonData.subjectColors || {}));
    }
    if (jsonData.ddays) localStorage.setItem(STORAGE_KEYS.DDAYS, ensureString(jsonData.ddays));
    if (jsonData.selectedSubject) localStorage.setItem('human_os_selected_subject_v1', ensureString(jsonData.selectedSubject));
    if (jsonData.meals) localStorage.setItem(STORAGE_KEYS.MEALS, ensureString(jsonData.meals));
    if (jsonData.dailyLogs) localStorage.setItem(STORAGE_KEYS.DAILY_LOGS, ensureString(jsonData.dailyLogs));
    if (jsonData.supplementarySlots) {
      const parsedSlots = safeParse(ensureString(jsonData.supplementarySlots), []);
      const normalizedSlots = Array.isArray(parsedSlots) ? parsedSlots.map(slot => ({
        ...slot,
        detailItem: typeof slot.detailItem === 'string' ? slot.detailItem : '',
        rekeepCount: Number.isFinite(Number(slot.rekeepCount)) && Number(slot.rekeepCount) >= 1 ? Number(slot.rekeepCount) : 1
      })) : [];
      localStorage.setItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS, JSON.stringify(normalizedSlots));
    }
    if (jsonData.theme) {
      localStorage.setItem('dairy_theme', ensureString(jsonData.theme));
      if (['light','dark'].includes(jsonData.theme)) localStorage.setItem('humanos_ui_theme_v12', jsonData.theme);
    }
    
    if (jsonData.profile) {
      const localRaw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      const localProfile = safeParse(localRaw, { totalXP: 0 });
      const cloudProfile = safeParse(ensureString(jsonData.profile), { totalXP: 0 });
      
      // 경험치가 더 높은 쪽을 유지합니다 (다운그레이드 방지)
      if (cloudProfile.totalXP >= localProfile.totalXP) {
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, ensureString(jsonData.profile));
      } else {
        // 로컬 경험치가 더 높다면 로컬을 유지하고, 클라우드에 로컬 값을 덮어씌웁니다.
        jsonData.profile = localRaw;
      }
    }
    
    if (Object.hasOwn(jsonData, 'scoringEnabledAt') || jsonData.subjects || jsonData.lectures) {
      if (typeof jsonData.scoringEnabledAt === 'string' && Number.isFinite(Date.parse(jsonData.scoringEnabledAt))) localStorage.setItem('human_os_scoring_enabled_at', jsonData.scoringEnabledAt);
      else localStorage.removeItem('human_os_scoring_enabled_at');
    }
    if (jsonData.subjectRegistrations != null) localStorage.setItem(STORAGE_KEYS.SUBJECT_REGISTRATIONS, ensureString(jsonData.subjectRegistrations));
    else if (jsonData.subjects || jsonData.lectures || Object.hasOwn(jsonData, 'scoringEnabledAt')) localStorage.removeItem(STORAGE_KEYS.SUBJECT_REGISTRATIONS);
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent(RECOVERY_RECORD_EVENT));
    return true;
  },

  getAllTimeStats(startDate = '2026-10-11') {
    // Total Pomodoro
    const pomoRaw = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(pomoRaw, {});
    let totalPomodoroMins = 0;
    
    Object.entries(pomoData).forEach(([dateStr, day]) => {
      if (!startDate || dateStr >= startDate) {
        totalPomodoroMins += day.totalMinutes || 0;
      }
    });
    
    // Total Quests
    const questsRaw = localStorage.getItem(STORAGE_KEYS.QUESTS);
    const questsData = safeParse(questsRaw, {});
    let totalCompletedQuests = 0;
    
    Object.entries(questsData).forEach(([dateStr, dayQuests]) => {
      if (!startDate || dateStr >= startDate) {
        if (Array.isArray(dayQuests)) {
          totalCompletedQuests += dayQuests.filter(q => q.isCompleted).length;
        }
      }
    });
    
    // Total Diary Entries
    const diaryRaw = localStorage.getItem(STORAGE_KEYS.DIARY);
    const diaryData = safeParse(diaryRaw, []);
    const filteredDiary = diaryData.filter(e => {
      const d = e.dateStr || (e.date ? e.date.substring(0, 10) : '');
      return !startDate || (d && d >= startDate);
    });
    const totalDiaryEntries = filteredDiary.length;

    // Active days (days with at least pomodoro or quest or diary)
    const activeDaysSet = new Set([
      ...Object.keys(pomoData).filter(d => (!startDate || d >= startDate) && (pomoData[d].totalMinutes || 0) > 0),
      ...filteredDiary.map(e => e.dateStr || (e.date ? e.date.substring(0, 10) : '')).filter(Boolean)
    ]);

    return {
      totalFocusMins: totalPomodoroMins,
      totalCompletedQuests,
      totalPomodoroMins,
      totalDiaryEntries,
      activeDays: activeDaysSet.size,
      startDate: startDate || null
    };
  },

  // Custom Subjects Management
  getRegisteredSubjects() {
    const raw = localStorage.getItem(STORAGE_KEYS.SUBJECTS);
    if (raw) {
      const parsed = safeParse(raw, null);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    // Scan existing lectures to pre-populate with user's actual subjects
    const lectures = this.getLectures();
    const existing = new Set(lectures.length || localStorage.getItem(STORAGE_KEYS.POMODORO) ? ['세화','행소','재무','원가'] : ['일반 공부']);
    lectures.forEach(l => {
      if (l.subject && l.subject.trim()) existing.add(l.subject.trim());
    });
    return Array.from(existing);
  },

  getSubjects() {
    const registered = this.getRegisteredSubjects();
    const saved = safeParse(localStorage.getItem(STORAGE_KEYS.SUBJECT_ORDER), null);
    if (!Array.isArray(saved)) return registered;
    return [...new Set([...saved.filter(name => registered.includes(name)), ...registered])];
  },

  moveSubject(name, direction) {
    const subjects = this.getSubjects();
    const from = subjects.indexOf(name);
    const to = from + direction;
    if (from < 0 || ![-1, 1].includes(direction) || to < 0 || to >= subjects.length) return subjects;
    [subjects[from], subjects[to]] = [subjects[to], subjects[from]];
    localStorage.setItem(STORAGE_KEYS.SUBJECT_ORDER, JSON.stringify(subjects));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('subjects-updated'));
    return subjects;
  },

  // Keep name history even after deletion; unknown legacy registration dates are never inferred.
  getSubjectRegistrations() {
    const raw = safeParse(localStorage.getItem(STORAGE_KEYS.SUBJECT_REGISTRATIONS), []);
    return Array.isArray(raw) ? raw.filter(r => r && typeof r.name === 'string' && (r.registeredAt === null || (typeof r.registeredAt === 'string' && Number.isFinite(Date.parse(r.registeredAt))))) : [];
  },
  isSubjectScoringEnabled(name) {
    const at = this.getScoringEnabledAt();
    const entry = this.getSubjectRegistrations().find(r => r.name === name);
    return Boolean(at && entry?.registeredAt && Date.parse(entry.registeredAt) >= Date.parse(at));
  },
  saveSubjects(subjects) {
    if (!Array.isArray(subjects)) return;
    const records = new Map(this.getSubjectRegistrations().map(r => [r.name, r]));
    const oldNames = new Set([...this.getSubjects(), ...this.getLectures().map(l => l.subject)]);
    for (const name of oldNames) if (name && !records.has(name)) records.set(name, {name, registeredAt: null});
    for (const name of subjects) if (name && !records.has(name)) records.set(name, {name, registeredAt: new Date().toISOString()});
    localStorage.setItem(STORAGE_KEYS.SUBJECT_REGISTRATIONS, JSON.stringify([...records.values()]));
    if (localStorage.getItem(STORAGE_KEYS.SUBJECT_ORDER) !== null) {
      const registered = this.getRegisteredSubjects().filter(name => subjects.includes(name));
      localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify([...new Set([...registered, ...subjects])]));
      localStorage.setItem(STORAGE_KEYS.SUBJECT_ORDER, JSON.stringify(subjects));
    } else {
      localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
    }
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('subjects-updated'));
  },

  addSubject(name) {
    const trimmed = name?.trim();
    if (!trimmed) return;
    const list = this.getSubjects();
    if (!list.includes(trimmed)) {
      list.push(trimmed);
      this.saveSubjects(list);
    }
  },

  deleteSubject(name) {
    const list = this.getSubjects().filter(s => s !== name);
    this.saveSubjects(list);
  },

  getSubjectColors() {
    return loadSubjectColors();
  },

  saveSubjectColor(name, color) {
    if (!this.getSubjects().includes(name) || (color !== null && !isHexSubjectColor(color))) return false;
    const colors = loadSubjectColors();
    if (color === null) delete colors[name];
    else Object.defineProperty(colors, name, {value:color.toLowerCase(), writable:true, enumerable:true, configurable:true});
    localStorage.setItem(STORAGE_KEYS.SUBJECT_COLORS, JSON.stringify(colors));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('subjects-updated'));
    return true;
  },

  getSubjectColor(name, customList = null) {
    return getSubjectColor(name, customList || this.getSubjects());
  },

  // Custom D-Days Management (1차, 2차 시험 등)
  getDDays() {
    const raw = localStorage.getItem(STORAGE_KEYS.DDAYS);
    return safeParse(raw, []);
  },

  saveDDays(ddays) {
    if (!Array.isArray(ddays)) return;
    localStorage.setItem(STORAGE_KEYS.DDAYS, JSON.stringify(ddays));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('ddays-updated'));
  },

  // --- Meal Tracking (식사 시간 스톱워치 & 통계) ---
  getMeals() {
    const raw = localStorage.getItem(STORAGE_KEYS.MEALS);
    return safeParse(raw, {});
  },

  getMealsByDate(dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const all = this.getMeals();
    return all[dateStr] || [];
  },

  addMeal(dateStr, startTime, endTime, minutes, menu = '') {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const all = this.getMeals();
    if (!all[dateStr]) all[dateStr] = [];

    const newMeal = {
      id: `meal_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      startTime: startTime || '12:00',
      endTime: endTime || '12:30',
      minutes: Math.max(1, Math.round(minutes)),
      menu: (menu || '').trim(),
      timestamp: Date.now()
    };

    all[dateStr].push(newMeal);
    all[dateStr].sort((a, b) => a.startTime.localeCompare(b.startTime));
    localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(all));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('meals-updated', { detail: { kind: 'meal', date: dateStr, mealId: newMeal.id } }));
    return newMeal;
  },

  removeMeal(dateStr, mealId) {
    const all = this.getMeals();
    if (!all[dateStr]) return false;
    all[dateStr] = all[dateStr].filter(m => m.id !== mealId);
    localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(all));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('meals-updated'));
    return true;
  },

  updateMeal(dateStr, mealId, updates) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const all = this.getMeals();
    if (!all[dateStr]) return null;
    const idx = all[dateStr].findIndex(m => m.id === mealId);
    if (idx === -1) return null;
    const previousMenu = all[dateStr][idx].menu;
    const updated = {
      ...all[dateStr][idx],
      ...updates,
      updatedAt: Date.now()
    };
    all[dateStr][idx] = updated;
    if (updates.startTime) {
      all[dateStr].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(all));
    this._dispatchSync();
    const detail = previousMenu !== updated.menu ? { kind: 'meal', date: dateStr, mealId } : undefined;
    window.dispatchEvent(new CustomEvent('meals-updated', { detail }));
    return updated;
  },

  getWeeklyMealMinutes(sundayDateStr) {
    const all = this.getMeals();
    let total = 0;
    const start = new Date(sundayDateStr);
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const ds = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      const list = all[ds] || [];
      list.forEach(m => { total += (m.minutes || 0); });
    }
    return total;
  },

  // --- Daily Logs (수면 기록 bedTime / wakeTime & 오늘의 성취도 satisfaction) ---
  getDailyLogs() {
    const raw = localStorage.getItem(STORAGE_KEYS.DAILY_LOGS);
    return safeParse(raw, {});
  },

  getDailyLogByDate(dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const all = this.getDailyLogs();
    return all[dateStr] || { bedTime: '', wakeTime: '', satisfaction: null, diary: '', note: '' };
  },

  saveDailyLog(dateStr, logData) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const all = this.getDailyLogs();
    const existing = all[dateStr] || { bedTime: '', wakeTime: '', satisfaction: null, diary: '', note: '' };
    const nextLog = {
      ...existing,
      ...logData,
      updatedAt: Date.now()
    };

    // 수면 시간(bedTime, wakeTime)이 입력된 경우, 취침일(bedDate)과 기상일(wakeDate)을 판별하여 JSON에 명시 기록
    const sleepChanged = ['bedTime','wakeTime','bedDateType'].some(k => Object.hasOwn(logData,k));
    if (sleepChanged && !Object.hasOwn(logData,'bedDateType')) nextLog.bedDateType = inferBedDateType(nextLog.bedTime,nextLog.wakeTime);
    const finalBedTime = nextLog.bedTime;
    const finalWakeTime = nextLog.wakeTime;
    if (finalBedTime && finalWakeTime) {
      const [bH, bM] = finalBedTime.split(':').map(Number);
      const [wH, wM] = finalWakeTime.split(':').map(Number);
      if (!isNaN(bH) && !isNaN(wH)) {
        const bTotal = bH * 60 + (bM || 0);
        const wTotal = wH * 60 + (wM || 0);
        
        // 사용자가 명시적으로 선택한 bedDateType('prev' | 'same')이 있으면 최우선 적용,
        // 없으면 bTotal > wTotal 또는 12:00 이후 취침 시 전날(prev)로 기본 추론
        let bedDateType = nextLog.bedDateType;
        if (!bedDateType || (bedDateType !== 'prev' && bedDateType !== 'same')) {
          bedDateType = inferBedDateType(finalBedTime, finalWakeTime);
        }
        nextLog.bedDateType = bedDateType;

        if (!calculateSleepDuration(finalBedTime, finalWakeTime, bedDateType)) {
          delete nextLog.bedDate; delete nextLog.wakeDate;
        } else if (bedDateType === 'prev') {
          const [y, m, d] = dateStr.split('-').map(Number);
          const prevDate = new Date(y, m - 1, d - 1);
          const prevDateStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(prevDate.getDate()).padStart(2, '0')}`;
          nextLog.bedDate = prevDateStr;
          nextLog.wakeDate = dateStr;
        } else {
          nextLog.bedDate = dateStr;
          nextLog.wakeDate = dateStr;
        }
      }
    } else {
      delete nextLog.bedDate;
      delete nextLog.wakeDate;
      // Keep the user-selected date type while entering the other time.
    }

    all[dateStr] = nextLog;
    localStorage.setItem(STORAGE_KEYS.DAILY_LOGS, JSON.stringify(all));
    this._dispatchSync();
    const sleepUpdated = sleepChanged && ['bedTime', 'wakeTime', 'bedDateType', 'bedDate', 'wakeDate']
      .some(key => existing[key] !== nextLog[key]);
    window.dispatchEvent(new CustomEvent(DAILY_LOG_EVENT, {
      detail: { date: dateStr, log: nextLog, kind: sleepUpdated ? 'sleep' : undefined }
    }));
    return all[dateStr];
  },

  addQuickDiaryEntry(dateStr, text, now = new Date()) {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const date = dateStr || this._dateToStr(now);
    const time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    const entry = {id:`entry_${now.getTime()}_${Math.random().toString(36).slice(2,8)}`,text:trimmed,createdAt:now.toISOString(),time};
    const parts = diaryParts(this.getDailyLogByDate(date));
    const log = this.saveDailyLog(date,diaryPayload(parts.reflection,[...parts.entries,entry]));
    return {entry,log};
  },

  setSatisfaction(dateStr, satisfaction) {
    return this.saveDailyLog(dateStr, { satisfaction });
  },

  setSleepTimes(dateStr, bedTime, wakeTime, bedDateType = null) {
    const payload = { bedTime, wakeTime };
    if (bedDateType) payload.bedDateType = bedDateType;
    return this.saveDailyLog(dateStr, payload);
  },

  // --- Daily Defense Mission Status (최저 방어선 & 정상 주행) ---
  getDailyDefenseStatus(dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }

    const isVac = this.isLegacyRestDay(dateStr);
    const lectures = this.getLectures();
    const todayReviews = [];
    lectures.forEach(lec => {
      (lec.reviews || []).forEach(rev => {
        if (rev.targetDate === dateStr) {
          todayReviews.push(rev);
        }
      });
    });

    const totalReviews = todayReviews.length;
    const completedReviews = todayReviews.filter(r => r.isCompleted).length;

    // 1단계 [최저 방어선]: 오늘 예정된 에빙하우스 복습 100% 완료
    const isStep1Cleared = totalReviews > 0 && completedReviews === totalReviews;

    // 2단계 [정상 주행]: 오늘 새 강의 수강 + 해당 강의 1일차 복습 완료
    const dailySessions = this.getDailySessions(dateStr);
    const hasLectureStudySession = (dailySessions || []).some(s => s.activityType === 'lecture' && s.type === 'focus');
    const lecturesCreatedToday = lectures.filter(lec => (lec.dateAdded || lec.createdAt) === dateStr);
    const hasNewLecture = lecturesCreatedToday.length > 0 || hasLectureStudySession;

    // 해당 강의 1일차 복습 완료: 오늘 생성된 강의 중 1일차(dayOffset === 1) 복습이 완료되었는지 확인
    const hasDay1ReviewCompleted = lecturesCreatedToday.some(lec =>
      (lec.reviews || []).some(r => r.dayOffset === 1 && r.isCompleted)
    );

    const isStep2Cleared = isStep1Cleared && hasNewLecture && hasDay1ReviewCompleted;

    let status = 'none';
    if (isStep2Cleared) {
      status = 'full_cleared';
    } else if (isStep1Cleared) {
      status = 'review_cleared';
    }

    // dailyLogs[dateStr]에 defenseStatus 저장 (하위 호환 및 백업/내보내기 필드)
    const allLogs = this.getDailyLogs();
    const existingLog = allLogs[dateStr];
    if (!existingLog || existingLog.defenseStatus !== status) {
      const updatedLog = {
        ...(existingLog || { bedTime: '', wakeTime: '', satisfaction: null, diary: '', note: '' }),
        defenseStatus: status,
        updatedAt: Date.now()
      };
      allLogs[dateStr] = updatedLog;
      localStorage.setItem(STORAGE_KEYS.DAILY_LOGS, JSON.stringify(allLogs));
    }

    return {
      status,
      isStep1Cleared,
      isStep2Cleared,
      totalReviews,
      completedReviews,
      hasNewLecture,
      hasDay1ReviewCompleted,
      isVacation: isVac
    };
  },

  // --- Supplementary Slots (막힌 문제 보충 슬롯 - 나중에 풀기/주말 보충) ---
  getSupplementarySlots() {
    const raw = localStorage.getItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS);
    const slots = safeParse(raw, []);
    if (!Array.isArray(slots)) return [];
    const normalized = slots.map(s => ({
      ...s,
      detailItem: typeof s.detailItem === 'string' ? s.detailItem : '',
      rekeepCount: Number.isFinite(Number(s.rekeepCount)) && Number(s.rekeepCount) >= 1 ? Number(s.rekeepCount) : 1
    }));
    // 과거 날짜순(오래된 등록일순 오름차순: 과거 날짜의 문제가 가장 먼저 보이도록 정렬)
    return normalized.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : (a.date ? new Date(a.date).getTime() : 0);
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : (b.date ? new Date(b.date).getTime() : 0);
      if (timeA && timeB && timeA !== timeB) return timeA - timeB;
      const idA = parseInt((a.id || '').split('_')[1], 10) || 0;
      const idB = parseInt((b.id || '').split('_')[1], 10) || 0;
      return idA - idB;
    });
  },

  addSupplementarySlot({ title, subject = '', memo = '', detailItem = '' }) {
    if (!title || !title.trim()) return null;
    const slots = this.getSupplementarySlots();
    const now = new Date();
    const dateStr = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    
    // Auto-detect subject from title if not explicitly given
    let resolvedSubject = (subject || '').trim();
    if (!resolvedSubject || resolvedSubject === '기타') {
      const subjects = this.getSubjects();
      for (const s of subjects) {
        if (title.includes(s)) {
          resolvedSubject = s;
          break;
        }
      }
    }
    // Fall back to currently selected subject if still empty or '기타'
    if (!resolvedSubject || resolvedSubject === '기타') {
      const currentSelected = localStorage.getItem('human_os_selected_subject_v1');
      if (currentSelected && currentSelected.trim()) {
        resolvedSubject = currentSelected.trim();
      } else {
        const subjects = this.getSubjects();
        if (subjects && subjects.length > 0) {
          resolvedSubject = subjects[0];
        }
      }
    }

    const finalSubject = resolvedSubject || '기타';
    const normalizeTitle = (t) => String(t || '').replace(/[\s-]/g, '').toLowerCase();
    const normNewTitle = normalizeTitle(title);

    // 동일 과목 & 정규화 제목이 일치하는 기존 완료(isCompleted: true) 이력 확인 (재킵 감지)
    const matchingExisting = slots.filter(
      s => (s.subject || '').trim() === finalSubject && normalizeTitle(s.title) === normNewTitle
    );
    const completedMatches = matchingExisting.filter(s => s.isCompleted);
    let rekeepCount = 1;
    if (completedMatches.length > 0) {
      const maxPrevCount = matchingExisting.reduce((max, s) => Math.max(max, Number(s.rekeepCount) || 1), 1);
      rekeepCount = Math.max(maxPrevCount, completedMatches.length) + 1;
    }

    const newSlot = {
      id: `slot_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      title: title.trim(),
      detailItem: (detailItem || '').trim(),
      subject: finalSubject,
      memo: (memo || '').trim(),
      rekeepCount,
      date: dateStr,
      isCompleted: false,
      completedAt: null,
      createdAt: now.toISOString()
    };

    slots.unshift(newSlot);
    localStorage.setItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS, JSON.stringify(slots));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('supplementary-slots-updated'));
    return newSlot;
  },

  toggleSupplementarySlot(slotId) {
    const slots = this.getSupplementarySlots();
    const idx = slots.findIndex(s => s.id === slotId);
    if (idx === -1) return null;
    const isNowCompleted = !slots[idx].isCompleted;
    slots[idx].isCompleted = isNowCompleted;
    slots[idx].completedAt = isNowCompleted ? new Date().toISOString() : null;
    slots[idx].updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS, JSON.stringify(slots));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('supplementary-slots-updated'));
    return slots[idx];
  },

  removeSupplementarySlot(slotId) {
    let slots = this.getSupplementarySlots();
    slots = slots.filter(s => s.id !== slotId);
    localStorage.setItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS, JSON.stringify(slots));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('supplementary-slots-updated'));
    return true;
  },

  updateSupplementarySlot(slotId, updates) {
    const slots = this.getSupplementarySlots();
    const idx = slots.findIndex(s => s.id === slotId);
    if (idx === -1) return null;
    const nextItem = { ...slots[idx], ...updates, updatedAt: new Date().toISOString() };
    if (updates && updates.isCompleted !== undefined) {
      if (updates.isCompleted && !nextItem.completedAt) {
        nextItem.completedAt = new Date().toISOString();
      } else if (!updates.isCompleted) {
        nextItem.completedAt = null;
      }
    }
    slots[idx] = nextItem;
    localStorage.setItem(STORAGE_KEYS.SUPPLEMENTARY_SLOTS, JSON.stringify(slots));
    this._dispatchSync();
    window.dispatchEvent(new CustomEvent('supplementary-slots-updated'));
    return slots[idx];
  },

  // --- Daily Goals (일간 목표 6h, 7h, 8h 차등) & Weekly Goals (주간 목표 36~42h + 휴가 반영) ---
  getDailyGoalStatus(totalMinutes) {
    const mins = Math.max(0, totalMinutes || 0);
    // 6h: 360m (1단계), 7h: 420m (2단계), 8h: 480m (3단계)
    let level = 0;
    if (mins >= 480) level = 3;
    else if (mins >= 420) level = 2;
    else if (mins >= 360) level = 1;

    let nextTarget = 360;
    let nextLabel = '1단계(6h)';
    let remainingMins = Math.max(0, 360 - mins);

    if (level === 1) {
      nextTarget = 420;
      nextLabel = '2단계(7h)';
      remainingMins = Math.max(0, 420 - mins);
    } else if (level === 2) {
      nextTarget = 480;
      nextLabel = '3단계(8h 울창)';
      remainingMins = Math.max(0, 480 - mins);
    } else if (level === 3) {
      nextTarget = 480;
      nextLabel = '3단계(8h 완벽) 달성 완료';
      remainingMins = 0;
    }

    return {
      totalMinutes: mins,
      hours: Math.floor(mins / 60),
      minsRemainder: mins % 60,
      level,
      is6hReached: mins >= 360,
      is7hReached: mins >= 420,
      is8hReached: mins >= 480,
      nextTarget,
      nextLabel,
      remainingMins
    };
  },

  getWeeklyGoalInfo(weekOffset = 0, refDate = new Date()) {
    const now = new Date(refDate);
    now.setDate(now.getDate() + weekOffset * 7);

    // Sun to Sat calendar week matching timetable and insights
    const latestDate = this._dateToStr(refDate);
    const dayOfWeek = now.getDay();
    const sunday = new Date(now);
    sunday.setDate(now.getDate() - dayOfWeek);
    sunday.setHours(0, 0, 0, 0);

    const rawPomo = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(rawPomo, {});

    let weeklyMinutes = 0;
    let vacationDaysCount = 0;
    const weekDays = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const ds = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      const rawMinutes = pomoData[ds]?.totalMinutes;
      const dayMins = ds <= latestDate && Number.isFinite(rawMinutes) && rawMinutes >= 0 ? rawMinutes : 0;
      const isVac = this.isLegacyRestDay(ds);

      weeklyMinutes += dayMins;
      if (isVac) vacationDaysCount++;

      weekDays.push({
        dateStr: ds,
        dayName: ['일', '월', '화', '수', '목', '금', '토'][i],
        minutes: dayMins,
        isVacation: isVac
      });
    }

    // Weekly Target with vacation consideration:
    // Standard week: 6 study days (with 1 day off) -> 36h (6h*6) to 42h (7h*6)
    // When vacation days V exist in this week:
    // Effective study days = Math.max(0, 6 - vacationDaysCount)
    const standardStudyDays = 6;
    const effectiveStudyDays = Math.max(0, standardStudyDays - vacationDaysCount);

    const targetMinHours = effectiveStudyDays * 6; // e.g. 36h, 30h, 24h ...
    const targetMaxHours = effectiveStudyDays * 7; // e.g. 42h, 35h, 28h ...

    const targetMinMins = targetMinHours * 60;
    const targetMaxMins = targetMaxHours * 60;

    const isMinReached = targetMinMins > 0 ? weeklyMinutes >= targetMinMins : true;
    const isMaxReached = targetMaxMins > 0 ? weeklyMinutes >= targetMaxMins : true;

    const progressPct = targetMinMins > 0
      ? Math.min(100, Math.round((weeklyMinutes / targetMinMins) * 100))
      : 100;

    const remainingToMinMins = Math.max(0, targetMinMins - weeklyMinutes);

    return {
      weeklyMinutes,
      weeklyHours: Number((weeklyMinutes / 60).toFixed(1)),
      vacationDaysCount,
      effectiveStudyDays,
      targetMinHours,
      targetMaxHours,
      targetMinMins,
      targetMaxMins,
      isMinReached,
      isMaxReached,
      progressPct,
      remainingToMinMins,
      weekDays
    };
  },

  getWeeklyGraphData(weeks = 8) {
    const rawQuests = localStorage.getItem(STORAGE_KEYS.QUESTS);
    const questsData = safeParse(rawQuests, {});
    
    const rawPomo = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(rawPomo, {});
    
    const now = new Date();
    const currentDayOfWeek = now.getDay() || 7; // 1-7 (Mon-Sun)
    const currentMonday = new Date(now);
    currentMonday.setDate(now.getDate() - currentDayOfWeek + 1);
    currentMonday.setHours(0, 0, 0, 0);

    const result = [];
    
    for (let w = weeks - 1; w >= 0; w--) {
      let mainQuestsCount = 0;
      let subQuestsCount = 0;
      let pomoMins = 0;
      
      const startDay = new Date(currentMonday);
      startDay.setDate(currentMonday.getDate() - w * 7);
      const endDay = new Date(startDay);
      endDay.setDate(startDay.getDate() + 6);
      
      const label = `${startDay.getMonth()+1}/${startDay.getDate()}~${endDay.getMonth()+1}/${endDay.getDate()}`;
      
      for(let i=0; i<7; i++) {
         const d = new Date(startDay);
         d.setDate(startDay.getDate() + i);
         const dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
         
         if (questsData[dateStr]) {
           if(Array.isArray(questsData[dateStr])) {
             mainQuestsCount += questsData[dateStr].filter(q => q.isCompleted && q.type !== 'sub').length;
             // subquests are ignored
           }
         }
         if (pomoData[dateStr]) {
           pomoMins += pomoData[dateStr].totalMinutes || 0;
         }
      }
      
      result.push({
        name: label,
        mainQuests: mainQuestsCount,
        subQuests: subQuestsCount,
        pomodoroMins: pomoMins
      });
    }
    return result;
  },

  // --- Detailed Study Sessions & Time Waste Analysis ---
  logStudySession(dateStr, type, startTimeStr, endTimeStr, durationMins, subject = null, activityType = null, endReason = null, isCircuitBreaker = false, extraFields = null) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const raw = localStorage.getItem(STORAGE_KEYS.STUDY_SESSIONS);
    const data = safeParse(raw, {});
    if (!data[dateStr]) data[dateStr] = [];

    // Auto-resolve subject: explicit -> localStorage selected subject -> first registered subject
    let resolvedSubject = (subject || '').trim();
    if (!resolvedSubject) {
      const currentSelected = localStorage.getItem('human_os_selected_subject_v1');
      if (currentSelected && currentSelected.trim()) {
        resolvedSubject = currentSelected.trim();
      } else {
        const subjects = this.getSubjects();
        if (subjects && subjects.length > 0) {
          resolvedSubject = subjects[0];
        }
      }
    }

    // Auto-resolve activityType: explicit -> localStorage timer mode -> 'review'
    let resolvedActivityType = activityType;
    if (!resolvedActivityType) {
      resolvedActivityType = localStorage.getItem('human_os_timer_mode_v1') || 'review';
    }

    // Auto-resolve endReason: 'completed' | 'completed_early' | 'interrupted' | 'pause'
    let resolvedEndReason = endReason;
    if (!resolvedEndReason) {
      resolvedEndReason = type === 'pause' ? 'pause' : 'completed';
    }

    const newSession = {
      id: `sess_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type, // 'focus' | 'pause'
      startTime: startTimeStr, // "14:00"
      endTime: endTimeStr,     // "14:25"
      durationMins: Math.max(1, Math.round(durationMins)),
      timestamp: Date.now(),
      subject: resolvedSubject || '기타',
      activityType: resolvedActivityType,
      endReason: resolvedEndReason,
      ...(isCircuitBreaker ? { isCircuitBreaker: true } : {}),
      ...(extraFields && typeof extraFields === 'object' ? extraFields : {})
    };

    data[dateStr].push(newSession);
    localStorage.setItem(STORAGE_KEYS.STUDY_SESSIONS, JSON.stringify(data));
    this._dispatchSync();
    return newSession;
  },

  getDailySessions(dateStr) {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDY_SESSIONS);
    const data = safeParse(raw, {});
    return data[dateStr] || [];
  },

  getDailySessionTimeline(dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const sessions = this.getDailySessions(dateStr);
    const pomodoroData = this.getPomodoroByDate(dateStr);

    // Create 144 slots (10-minute granularity for 24 hours)
    const slots = Array.from({ length: 144 }, (_, idx) => {
      const hour = Math.floor(idx / 6);
      const minute = (idx % 6) * 10;
      const hourStr = hour.toString().padStart(2, '0');
      const minStr = minute.toString().padStart(2, '0');
      
      const nextTotalMins = (idx + 1) * 10;
      const nextHour = Math.floor(nextTotalMins / 60) % 24;
      const nextMin = nextTotalMins % 60;
      const nextHourStr = nextHour.toString().padStart(2, '0');
      const nextMinStr = nextMin.toString().padStart(2, '0');
      
      const isSleepTime = hour >= 23 || hour < 5;

      return {
        idx,
        hour,
        minute,
        label: `${hourStr}:${minStr}`,
        fullRangeLabel: `${hourStr}:${minStr} ~ ${nextHourStr}:${nextMinStr}`,
        isSleepTime,
        focusMins: 0,
        pauseMins: 0,
        capacityMins: 10
      };
    });

    // 1. Detailed study sessions
    if (sessions && sessions.length > 0) {
      sessions.forEach(sess => {
        if (!sess.startTime) return;
        const [hStr, mStr] = sess.startTime.split(':');
        const h = parseInt(hStr, 10);
        const m = parseInt(mStr || '0', 10);
        if (!isNaN(h) && h >= 0 && h < 24) {
          const slotIdx = h * 6 + Math.min(5, Math.floor(m / 10));
          const mins = Math.min(10, sess.durationMins || 1);
          if (sess.type === 'focus') {
            slots[slotIdx].focusMins = Math.min(10, slots[slotIdx].focusMins + mins);
          } else if (sess.type === 'pause') {
            slots[slotIdx].pauseMins = Math.min(10, slots[slotIdx].pauseMins + mins);
          }
        }
      });
    }

    // 2. Legacy Pomodoro timestamps backward compatibility integration
    if (pomodoroData && pomodoroData.timestamps && pomodoroData.timestamps.length > 0) {
      pomodoroData.timestamps.forEach(ts => {
        let hour = -1;
        let minute = 0;
        let mins = 25;

        let timeStr = typeof ts === 'string' ? ts : (ts && ts.time ? ts.time : '');
        mins = (typeof ts === 'object' && ts.minutes) ? ts.minutes : 25;

        if (timeStr) {
          if (timeStr.includes('T')) {
            const timePart = timeStr.split('T')[1];
            if (timePart && timePart.includes(':')) {
              const parts = timePart.split(':');
              hour = parseInt(parts[0], 10);
              minute = parseInt(parts[1], 10);
              if (timeStr.endsWith('Z')) {
                const dObj = new Date(timeStr);
                hour = dObj.getHours();
                minute = dObj.getMinutes();
              }
            }
          } else if (timeStr.includes(':')) {
            const parts = timeStr.split(':');
            hour = parseInt(parts[0], 10);
            minute = parseInt(parts[1] || '0', 10);
          }
        }

        if (!isNaN(hour) && hour >= 0 && hour < 24) {
          // The recorded time is the COMPLETION time. Calculate actual START time.
          const completionTotalMins = hour * 60 + (isNaN(minute) ? 0 : minute);
          const startTotalMins = Math.max(0, completionTotalMins - mins);
          const startHour = Math.floor(startTotalMins / 60);
          const startMin = startTotalMins % 60;
          const startSlotIdx = Math.min(143, startHour * 6 + Math.floor(startMin / 10));
          
          let remaining = mins;
          for (let currIdx = startSlotIdx; currIdx < 144 && remaining > 0; currIdx++) {
            const alloc = Math.min(10 - slots[currIdx].focusMins, remaining);
            if (alloc > 0) {
              slots[currIdx].focusMins += alloc;
              remaining -= alloc;
            }
          }
        }
      });
    }

    // 3. Fallback: If totalMinutes in pomodoroData exceeds timeline focusMins, auto-allocate remaining mins
    if (pomodoroData && pomodoroData.totalMinutes > 0) {
      const currentTimelineFocusMins = slots.reduce((sum, slot) => sum + slot.focusMins, 0);
      if (pomodoroData.totalMinutes > currentTimelineFocusMins) {
        let remainingToDistribute = pomodoroData.totalMinutes - currentTimelineFocusMins;
        // Distribute fallback to active daytime 10-min slots starting from 09:00 (slots 54 to 137)
        for (let idx = 54; idx <= 137 && remainingToDistribute > 0; idx++) {
          const add = Math.min(10 - slots[idx].focusMins, remainingToDistribute);
          if (add > 0) {
            slots[idx].focusMins += add;
            remainingToDistribute -= add;
          }
        }
      }
    }

    slots.forEach(slot => {
      slot.idleMins = Math.max(0, 10 - slot.focusMins - slot.pauseMins);
      if (slot.focusMins > 0) {
        slot.status = 'focus';
      } else if (slot.pauseMins > 0) {
        slot.status = 'pause';
      } else if (slot.isSleepTime) {
        slot.status = 'sleep';
      } else {
        slot.status = 'idle';
      }
    });

    return slots;
  },

  getTimeWasteAnalysis(daysCount = 7) {
    const dailyTrends = [];
    // 144 slots aggregate
    const slotAggregate = Array.from({ length: 144 }, (_, idx) => {
      const hour = Math.floor(idx / 6);
      const minute = (idx % 6) * 10;
      const hourStr = hour.toString().padStart(2, '0');
      const minStr = minute.toString().padStart(2, '0');

      const nextTotalMins = (idx + 1) * 10;
      const nextHour = Math.floor(nextTotalMins / 60) % 24;
      const nextMin = nextTotalMins % 60;
      const nextHourStr = nextHour.toString().padStart(2, '0');
      const nextMinStr = nextMin.toString().padStart(2, '0');

      return {
        idx,
        hour,
        minute,
        label: `${hourStr}:${minStr} ~ ${nextHourStr}:${nextMinStr}`,
        isSleepTime: hour >= 23 || hour < 5,
        totalFocusMins: 0,
        totalPauseMins: 0,
        totalIdleMins: 0
      };
    });

    const today = new Date();
    let totalAllFocusMins = 0;
    let totalAllPauseMins = 0;
    let totalAllIdleMins = 0;

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
      const dayName = ['일','월','화','수','목','금','토'][d.getDay()];

      const timeline = this.getDailySessionTimeline(dateStr);
      let dayFocus = 0;
      let dayPause = 0;

      // Active waking hours: 05:00 ~ 23:00 (slots 30 to 137 = 108 slots * 10m = 1,080m = 18시간)
      const activeWindowSlots = timeline.filter(s => !s.isSleepTime);
      activeWindowSlots.forEach(slot => {
        dayFocus += slot.focusMins;
        dayPause += slot.pauseMins;

        slotAggregate[slot.idx].totalFocusMins += slot.focusMins;
        slotAggregate[slot.idx].totalPauseMins += slot.pauseMins;
        const wasteInSlot = Math.max(0, 10 - slot.focusMins - slot.pauseMins);
        slotAggregate[slot.idx].totalIdleMins += wasteInSlot;
      });

      // 18시간(1,080분) 중 공부/휴식 안 한 비어있는 시간 = 낭비 시간 (취침시간 23:00~05:00 6시간 제외)
      const dayWaste = Math.max(0, 1080 - dayFocus - dayPause);

      totalAllFocusMins += dayFocus;
      totalAllPauseMins += dayPause;
      totalAllIdleMins += dayWaste;

      dailyTrends.push({
        date: dateStr.substring(5),
        fullDate: dateStr,
        dayName,
        focusMins: dayFocus,
        pauseMins: dayPause,
        wasteMins: dayWaste
      });
    }

    // Top 3 waste slots among active waking hours (Calculated based on 1-HOUR intervals for practical insights)
    const hourlyAggregate = Array.from({ length: 24 }, (_, hour) => {
      let timeLabel = '';
      if (hour >= 5 && hour < 12) timeLabel = '오전';
      else if (hour >= 12 && hour < 18) timeLabel = '오후';
      else if (hour >= 18 && hour < 23) timeLabel = '저녁';
      else timeLabel = '밤/취침';

      const nextHourStr = (hour + 1).toString().padStart(2, '0');
      const hourStr = hour.toString().padStart(2, '0');

      return {
        hour,
        label: `${timeLabel} ${hourStr}:00 ~ ${nextHourStr}:00`,
        isSleepTime: hour >= 23 || hour < 5,
        totalFocusMins: 0,
        totalPauseMins: 0,
        totalIdleMins: 0
      };
    });

    // Sum up 10-min slots into 1-hour buckets for active waking hours
    slotAggregate.filter(s => !s.isSleepTime).forEach(slot => {
      hourlyAggregate[slot.hour].totalFocusMins += slot.totalFocusMins;
      hourlyAggregate[slot.hour].totalPauseMins += slot.totalPauseMins;
      hourlyAggregate[slot.hour].totalIdleMins += slot.totalIdleMins;
    });

    const activeHourlyAgg = hourlyAggregate.filter(h => !h.isSleepTime);
    const sortedByWaste = [...activeHourlyAgg].sort((a, b) => b.totalIdleMins - a.totalIdleMins);

    const topIdleSlots = sortedByWaste.slice(0, 3).map(slot => {
      const avgIdleMins = Math.round(slot.totalIdleMins / daysCount);
      return {
        hour: slot.hour,
        label: slot.label,
        avgIdleMins,
        totalFocusMins: slot.totalFocusMins
      };
    });

    return {
      dailyTrends,
      topIdleSlots,
      totalFocusMins: totalAllFocusMins,
      totalPauseMins: totalAllPauseMins,
      totalWasteMins: totalAllIdleMins,
      avgDailyFocusMins: Math.round(totalAllFocusMins / daysCount),
      avgDailyWasteMins: Math.round(totalAllIdleMins / daysCount)
    };
  },

  triggerBackupDownload() {
    const data = this.getAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const now = new Date();
    const localDateStr = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    a.href = url;
    a.download = `human-os-backup-${localDateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  // --- Theme Management ---
  getTheme() {
    return localStorage.getItem('dairy_theme') || 'theme-pixel';
  },

  setTheme(themeName) {
    localStorage.setItem('dairy_theme', themeName);
  },

  // --- RPG Gamification ---
  getUserProfile() {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    if (!raw || raw === '[object Object]') {
       // 최초 진입 시 혹시 과거 기록이 있으면 모두 모아서 계산
       this.recalculateTotalXP();
    }
    const updatedRaw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    return safeParse(updatedRaw, { totalXP: 0 });
  },

  recalculateTotalXP() {
    // 저장된 모든 퀘스트와 뽀모도로를 긁어모아 정확한 XP를 재계산합니다. (오류 복구용)
    const { totalCompletedQuests, totalPomodoroMins } = this.getAllTimeStats(null);
    // 메인=10, 서브=5 지만, stats에서 구분이 어려우면 일괄 재계산
    
    const questsRaw = localStorage.getItem(STORAGE_KEYS.QUESTS);
    const questsData = safeParse(questsRaw, {});
    let calculatedXP = 0;
    
    Object.values(questsData).forEach(dayQuests => {
      if (Array.isArray(dayQuests)) {
        const mainQuests = dayQuests.filter(q => q.type === 'main' || !q.type);
        dayQuests.forEach(q => {
          if (q.isCompleted) {
            if (q.type === 'sub') {
              calculatedXP += 5;
            } else {
              const idx = mainQuests.findIndex(mq => mq.id === q.id);
              calculatedXP += (idx + 1) * 10;
            }
          }
        });
      }
    });

    const pomoRaw = localStorage.getItem(STORAGE_KEYS.POMODORO);
    const pomoData = safeParse(pomoRaw, {});
    Object.values(pomoData).forEach(day => {
      if (day) {
        if (day.timestamps && day.timestamps.length > 0) {
          day.timestamps.forEach(ts => {
            const minutes = typeof ts === 'string' ? 25 : (ts.minutes || 25);
            calculatedXP += minutes;
          });
        } else if (typeof day.count === 'number') {
          calculatedXP += (day.count * 25);
        }
      }
    });

    localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify({ totalXP: calculatedXP }));
    this._dispatchSync();
    return calculatedXP;
  },

  // Legacy API retained for old callers; no new XP is earned or deducted.
  addXP(points) { return this.getUserProfile().totalXP; },

  getLevelInfo(totalXP) {
    let level = 1;
    let accumulatedXP = 0;
    let xpIntoLevel = totalXP;
    let xpForNextLevel = 0;
    
    while (true) {
      // RPG Curve: Fast early game, slow late game.
      let currentTotal = Math.floor(7.5 * Math.pow(level, 2.05));
      let nextTotal = Math.floor(7.5 * Math.pow(level + 1, 2.05));
      let requiredForNext = nextTotal - currentTotal;
      
      if (xpIntoLevel >= requiredForNext) {
        xpIntoLevel -= requiredForNext;
        accumulatedXP += requiredForNext;
        level++;
      } else {
        xpForNextLevel = requiredForNext;
        break;
      }
    }
    
    // 5 Tiers with Divisions
    let tier = 'bronze';
    let tierName = '브론즈';
    let tierColor = '#cd7f32';
    let title = '🥉 브론즈 III (시작하는 도전자)';
    let avatarRank = 0; // 0: adventurer, 1: rank1, 2: rank2, 3: rank3, 4: rank4

    if (level < 4) {
      tier = 'bronze'; tierName = '브론즈 III'; tierColor = '#cd7f32'; title = '🥉 브론즈 III (시작하는 도전자)'; avatarRank = 0;
    } else if (level < 7) {
      tier = 'bronze'; tierName = '브론즈 II'; tierColor = '#cd7f32'; title = '🥉 브론즈 II (습관 형성러)'; avatarRank = 0;
    } else if (level < 10) {
      tier = 'bronze'; tierName = '브론즈 I'; tierColor = '#cd7f32'; title = '🥉 브론즈 I (집중 루키)'; avatarRank = 0;
    } else if (level < 16) {
      tier = 'silver'; tierName = '실버 III'; tierColor = '#94a3b8'; title = '🥈 실버 III (열정 수험생)'; avatarRank = 1;
    } else if (level < 23) {
      tier = 'silver'; tierName = '실버 II'; tierColor = '#94a3b8'; title = '🥈 실버 II (지식 탐구자)'; avatarRank = 1;
    } else if (level < 30) {
      tier = 'silver'; tierName = '실버 I'; tierColor = '#94a3b8'; title = '🥈 실버 I (흔들림 없는 러너)'; avatarRank = 1;
    } else if (level < 43) {
      tier = 'gold'; tierName = '골드 III'; tierColor = '#f59e0b'; title = '🥇 골드 III (정예 수험생)'; avatarRank = 2;
    } else if (level < 56) {
      tier = 'gold'; tierName = '골드 II'; tierColor = '#f59e0b'; title = '🥇 골드 II (고수 회독러)'; avatarRank = 2;
    } else if (level < 70) {
      tier = 'gold'; tierName = '골드 I'; tierColor = '#f59e0b'; title = '🥇 골드 I (합격 안정권)'; avatarRank = 2;
    } else if (level < 86) {
      tier = 'platinum'; tierName = '플래티넘 III'; tierColor = '#06b6d4'; title = '💎 플래티넘 III (회독 장인)'; avatarRank = 3;
    } else if (level < 103) {
      tier = 'platinum'; tierName = '플래티넘 II'; tierColor = '#06b6d4'; title = '💎 플래티넘 II (절대 집중자)'; avatarRank = 3;
    } else if (level < 120) {
      tier = 'platinum'; tierName = '플래티넘 I'; tierColor = '#06b6d4'; title = '💎 플래티넘 I (합격 수석권)'; avatarRank = 3;
    } else {
      tier = 'master'; tierName = '그랜드 마스터'; tierColor = '#a855f7'; title = '👑 그랜드 마스터 (최종 합격 · 예비 세무사)'; avatarRank = 4;
    }

    const progressPercent = Math.min(100, Math.floor((xpIntoLevel / xpForNextLevel) * 100));

    return {
      level,
      tier,
      tierName,
      tierColor,
      title,
      avatarRank,
      totalXP,
      xpIntoLevel,
      xpNeededForLevel: xpForNextLevel,
      progressPercent
    };
  },

  // --- Phase 2: Ebbinghaus Lectures ---
  getScoringEnabledAt() { return localStorage.getItem('human_os_scoring_enabled_at'); },
  enableScoring() {
    if (!this.getScoringEnabledAt()) {
      const names = new Set([...this.getSubjects(), ...this.getLectures().map(l => l.subject), ...this.getSubjectRegistrations().map(r => r.name)]);
      localStorage.setItem(STORAGE_KEYS.SUBJECT_REGISTRATIONS, JSON.stringify([...names].filter(Boolean).map(name => ({name, registeredAt: null}))));
      localStorage.setItem('human_os_scoring_enabled_at', new Date().toISOString()); this._dispatchSync();
    }
    return this.getScoringEnabledAt();
  },
  getLectures() {
    const raw = localStorage.getItem(STORAGE_KEYS.LECTURES);
    const parsed = safeParse(raw, []);
    if (!Array.isArray(parsed)) return [];
    // Preserve historical evaluations in an archive, never treat them as active scoring.
    const archive = (row, fields) => {
      const copy = {...row};
      const historical = {...(row.legacyEvaluation || {})};
      for (const field of fields) {
        if (copy[field] !== undefined) historical[field] = copy[field];
        delete copy[field];
      }
      if (Object.keys(historical).length) copy.legacyEvaluation = historical;
      return copy;
    };
    const finance = new Map(readFinance().map(record => [record.id, record.rounds]));
    const scoreFields = ['score14','verdict14','score14CalculatedAt','score14Breakdown'];
    return parsed.filter(lec => lec && typeof lec === "object").map(lec => {
      const patternReview = isPatternReviewLecture(lec);
      const financeRounds = patternReview ? finance.get(lec.id) : null;
      const enabled = !patternReview && lec.scoringEnabled === true && this.isSubjectScoringEnabled(lec.subject);
      return {
        ...(enabled ? lec : archive(lec, scoreFields)),
        scoringEnabled: enabled,
        reviews: Array.isArray(lec.reviews) ? lec.reviews.filter(rev => rev && typeof rev === "object").map(rev => ({
          ...(enabled ? rev : archive(rev, [...scoreFields, 'achievement', 'difficulty'])),
          isSkipped: Boolean(rev.isSkipped),
          skippedAt: rev.skippedAt || null,
          markedOnly: Boolean(rev.markedOnly),
          ...financeCompletion(financeRounds?.[rev.id], rev, this._dateToStr)
        })) : []
      };
    });
  },

  isLegacyRestDay(dateStr) {
    if (!dateStr) return false;
    return this.getVacations().some(vac =>
      !vac.reviewOnly && dateStr >= vac.startDate && dateStr <= vac.endDate);
  },

  isVacationDate(dateStr) {
    if (!dateStr) return false;
    const vacations = this.getVacations();
    return vacations.some(vac => dateStr >= vac.startDate && dateStr <= vac.endDate);
  },

  isChristmasVacationDate(dateStr) {
    return this.getVacations().some(vac => vac.specialVacation === CHRISTMAS_VACATION_ID &&
      coversVacationDate(vac,dateStr));
  },

  _dateToStr(d) {
    return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
  },

  getAdjustedTargetDate(dateStr, vacations = this.getVacations()) {
    let currentStr = dateStr;
    if (!vacations || vacations.length === 0) return currentStr;

    let safetyCounter = 0;
    while (vacations.some(vac => coversVacationDate(vac,currentStr)) && safetyCounter < 365) {
      const d = new Date(currentStr + 'T00:00:00');
      d.setDate(d.getDate() + 1);
      currentStr = this._dateToStr(d);
      safetyCounter++;
    }
    return currentStr;
  },

  // Core: Count `offset` non-vacation days from startDateStr
  // Vacation days are treated as "non-existent" and don't count toward the interval
  getDateAfterNonVacationDays(startDateStr, offset, vacations = this.getVacations()) {
    const current = new Date(startDateStr + 'T00:00:00');
    let counted = 0;
    let safety = 0;
    while (counted < offset && safety < 730) {
      current.setDate(current.getDate() + 1);
      const str = this._dateToStr(current);
      if (!vacations.some(vac => coversVacationDate(vac,str))) {
        counted++;
      }
      safety++;
    }
    return this._dateToStr(current);
  },

  // Get target review date: 1일차 is same day (당일 시작), 4/7/14/30 are spaced by non-vacation days
  getTargetDateForReview(baseDateStr, offset, subject, patternReview = isPatternReviewSubject(subject), vacations = this.getVacations()) {
    if (patternReview) {
      const date = new Date(baseDateStr + 'T12:00:00');
      date.setDate(date.getDate() + offset - 1);
      return this.getAdjustedTargetDate(this._dateToStr(date),vacations);
    }
    if (offset === 1) {
      // 1일차 복습: 공부한 당일 시작
      return this.getAdjustedTargetDate(baseDateStr,vacations);
    }
    return this.getDateAfterNonVacationDays(baseDateStr, offset,vacations);
  },

  addLecture(subject, title, dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    
    const lectures = this.getLectures();
    
    // Ebbinghaus intervals: 1(당일), 4, 7, 14, 30 days (vacation days are invisible/skipped)
    const intervals = [1, 4, 7, 14, 30];
    
    const patternReview = isPatternReviewSubject(subject);
    const financeId = patternReview ? crypto.randomUUID() : null;
    const reviews = intervals.map(offset => {
      // 1일차는 공부한 당일(0일 뒤), 이후 4, 7, 14, 30은 해당 일수 뒤
      const targetDateStr = this.getTargetDateForReview(dateStr, offset, subject);

      return {
        id: financeId ? `rev_${financeId}_${offset}` : `rev_${Date.now()}_${offset}`,
        dayOffset: offset,
        targetDate: targetDateStr,
        isCompleted: false,
        completedAt: null,
        isSkipped: false,
        skippedAt: null,
        markedOnly: false
      };
    });

    const newLecture = {
      id: financeId ? `lec_${financeId}` : `lec_${Date.now()}`,
      dateAdded: dateStr,
      registeredAt: new Date().toISOString(),
      scoringEnabled: !patternReview && this.isSubjectScoringEnabled(subject),
      ...(subject === '원가' ? {reviewMode:'pattern'} : {}),
      subject: subject || '기타',
      title: title,
      reviews: reviews
    };

    lectures.push(newLecture);
    const vacations = this.getVacations();
    const activeDayOff = vacations.find(item => item.reviewOnly && !isAnniversaryReservation(item) && item.startDate === dateStr && Array.isArray(item.reviewMoves));
    const anniversary = vacations.find(isAnniversaryReservation);
    let vacationChanged = false;
    if (activeDayOff) {
      const potential = newLecture.reviews[0];
      if (potential.targetDate !== dateStr) {
        activeDayOff.reviewMoves.push({lectureId:newLecture.id, reviewId:potential.id, from:dateStr, to:potential.targetDate});
        vacationChanged = true;
      }
    }
    if (anniversary) {
      const otherVacations = vacations.filter(entry => entry !== anniversary);
      for (const review of newLecture.reviews) {
        const from = this.getTargetDateForReview(dateStr,review.dayOffset,subject,patternReview,otherVacations);
        if (from === review.targetDate) continue;
        anniversary.reviewMoves.push({lectureId:newLecture.id, reviewId:review.id, from, to:review.targetDate});
        vacationChanged = true;
      }
    }
    if (vacationChanged) this._saveVacationChange(vacations, lectures, true);
    else {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return newLecture;
  },

  updateLecture(lectureId, { subject, title }) {
    const lectures = this.getLectures();
    let updatedLecture = null;
    const nextLectures = lectures.map(lec => {
      if (lec.id === lectureId) {
        const nextSubject = subject === undefined ? lec.subject : (subject || '').trim() || '기타';
        const finance = readFinance().find(record => record.id === lec.id);
        const hasPatternRecords = Boolean(finance?.patterns.length || Object.keys(finance?.rounds || {}).length);
        if (lec.subject !== nextSubject && (lec.subject === '원가' || nextSubject === '원가') && hasPatternRecords) return lec;
        const hasProgress = lec.reviews.some(r => r.isCompleted || r.isSkipped) ||
          hasPatternRecords;
        const previousMode = isPatternReviewLecture(lec);
        const nextMode = nextSubject === lec.subject ? previousMode : isPatternReviewSubject(nextSubject);
        const changedMode = previousMode !== nextMode;
        updatedLecture = {
          ...lec,
          subject: nextSubject,
          ...(nextSubject === '원가' && nextSubject !== lec.subject
            ? {reviewMode:nextMode && (!hasProgress || previousMode) ? 'pattern' : 'standard'} : {}),
          ...(changedMode && !hasProgress ? {
            scoringEnabled: !nextMode && this.isSubjectScoringEnabled(nextSubject),
            reviews: lec.reviews.map(r => ({...r, targetDate:this.getTargetDateForReview(lec.dateAdded,r.dayOffset,nextSubject,nextMode)})),
          } : {}),
          ...(title !== undefined && title.trim() ? { title: title.trim() } : {})
        };
        return updatedLecture;
      }
      return lec;
    });
    if (updatedLecture) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(nextLectures));
      this._dispatchSync();
    }
    return updatedLecture;
  },

  deleteLecture(lectureId) {
    let lectures = this.getLectures();
    // Revert XP for any completed reviews
    const target = lectures.find(l => l.id === lectureId);
    if (target) {
      let xpToRevert = 0;
      target.reviews.forEach(r => {
        if (r.isCompleted) xpToRevert += 15; // 15 XP per review
      });
      if (xpToRevert > 0) this.addXP(-xpToRevert);
    }
    lectures = lectures.filter(l => l.id !== lectureId);
    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    this._dispatchSync();
  },

  completeReview(lectureId, reviewId, achievement = 'mid', markedOnly = false) {
    const lectures = this.getLectures();
    let found = false;
    let score14Result = null;
    const now = new Date();
    const actualCompletedDate = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    const normAch = normalizeAchievement(achievement);

    lectures.forEach(lec => {
      if (lec.id === lectureId) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId) {
            rev.isCompleted = true;
            rev.isSkipped = false;
            rev.skippedAt = null;
            rev.markedOnly = Boolean(markedOnly);
            rev.completedAt = now.toISOString();
            rev.completedDate = actualCompletedDate;
            rev.scheduledDate = rev.targetDate;

            if (rev.targetDate && actualCompletedDate > rev.targetDate) {
              const [tY, tM, tD] = rev.targetDate.split('-').map(Number);
              const [cY, cM, cD] = actualCompletedDate.split('-').map(Number);
              const diffDays = Math.max(1, Math.round((new Date(cY, cM - 1, cD) - new Date(tY, tM - 1, tD)) / (1000 * 60 * 60 * 24)));
              rev.isDelayed = true;
              rev.delayedDays = diffDays;
              rev.delayNote = `${rev.targetDate} 복습 과제를 ${actualCompletedDate}에 ${diffDays}일 지연 완료함`;
            } else {
              rev.isDelayed = false;
              rev.delayedDays = 0;
            }

            if (lec.scoringEnabled === true) {
              rev.achievement = normAch;
              rev.difficulty = normAch === 'high' ? 'easy' : (normAch === 'low' ? 'hard' : 'normal');
            }
            found = true;
          }
        });

        // 14일차 포함 1,4,7,14 채점 계산
        const evalResult = calculateLecture14Score(lec);
        if (evalResult) {
          lec.score14 = evalResult.score14;
          lec.verdict14 = evalResult.verdict;
          lec.score14CalculatedAt = now.toISOString();
          lec.score14Breakdown = evalResult.breakdown;
          score14Result = {
            lectureId: lec.id,
            subject: lec.subject,
            title: lec.title,
            ...evalResult
          };
        }
      }
    });

    if (found) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this.addXP(15);
      this._dispatchSync();
    }
    return { lectures, score14Result };
  },

  setReviewAchievement(lectureId, reviewId, achievement) {
    const lectures = this.getLectures();
    let found = false;
    let score14Result = null;
    const now = new Date();
    const normAch = normalizeAchievement(achievement);

    lectures.forEach(lec => {
      if (lec.id === lectureId && lec.scoringEnabled === true) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId) {
            rev.achievement = normAch;
            rev.difficulty = normAch === 'high' ? 'easy' : (normAch === 'low' ? 'hard' : 'normal');
            found = true;
          }
        });

        const evalResult = calculateLecture14Score(lec);
        if (evalResult) {
          lec.score14 = evalResult.score14;
          lec.verdict14 = evalResult.verdict;
          lec.score14CalculatedAt = now.toISOString();
          lec.score14Breakdown = evalResult.breakdown;
          score14Result = {
            lectureId: lec.id,
            subject: lec.subject,
            title: lec.title,
            ...evalResult
          };
        }
      }
    });

    if (found) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return { lectures, score14Result };
  },

  setReviewDifficulty(lectureId, reviewId, difficulty = null) {
    return this.setReviewAchievement(lectureId, reviewId, difficulty);
  },

  undoReview(lectureId, reviewId) {
    const lectures = this.getLectures();
    let found = false;
    
    lectures.forEach(lec => {
      if (lec.id === lectureId) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId && rev.isCompleted) {
            rev.isCompleted = false;
            rev.completedAt = null;
            delete rev.completedDate;
            delete rev.scheduledDate;
            delete rev.isDelayed;
            delete rev.delayedDays;
            delete rev.delayNote;
            delete rev.difficulty;
            delete rev.achievement;
            delete rev.needsReReview;
            delete rev.reReviewStatus;
            delete rev.hardRecordedAt;
            delete rev.easyRecordedAt;
            delete rev.normalRecordedAt;
            delete rev.reReviewCompletedAt;
            found = true;
          }
        });

        // 4개 회차 중 일부가 취소되면 score14 재계산 또는 정리
        const evalResult = calculateLecture14Score(lec);
        if (evalResult) {
          lec.score14 = evalResult.score14;
          lec.verdict14 = evalResult.verdict;
          lec.score14Breakdown = evalResult.breakdown;
        } else {
          delete lec.score14;
          delete lec.verdict14;
          delete lec.score14CalculatedAt;
          delete lec.score14Breakdown;
        }
      }
    });

    if (found) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this.addXP(-15);
      this._dispatchSync();
    }
    return lectures;
  },

  // 2원칙(4·7·14·30일차) X(스킵) 처리 (dayOffset === 1은 스킵 불가)
  skipReview(lectureId, reviewId, markedOnly = false) {
    const lectures = this.getLectures();
    let found = false;
    let blocked = false;
    let score14Result = null;
    const now = new Date();

    lectures.forEach(lec => {
      if (lec.id === lectureId) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId) {
            if (Number(rev.dayOffset) === 1) {
              blocked = true;
              return;
            }
            rev.isCompleted = false;
            rev.completedAt = null;
            rev.isSkipped = true;
            rev.skippedAt = now.toISOString();
            rev.markedOnly = Boolean(markedOnly);
            found = true;
          }
        });

        if (found) {
          const evalResult = calculateLecture14Score(lec);
          if (evalResult) {
            lec.score14 = evalResult.score14;
            lec.verdict14 = evalResult.verdict;
            lec.score14CalculatedAt = now.toISOString();
            lec.score14Breakdown = evalResult.breakdown;
            score14Result = {
              lectureId: lec.id,
              subject: lec.subject,
              title: lec.title,
              ...evalResult
            };
          }
        }
      }
    });

    if (found) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return { lectures, blocked, score14Result };
  },

  // 스킵 취소 (미완료로 복구)
  unskipReview(lectureId, reviewId) {
    const lectures = this.getLectures();
    let found = false;

    lectures.forEach(lec => {
      if (lec.id === lectureId) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId && rev.isSkipped) {
            rev.isSkipped = false;
            rev.skippedAt = null;
            rev.markedOnly = false;
            found = true;
          }
        });

        if (found) {
          const evalResult = calculateLecture14Score(lec);
          if (evalResult) {
            lec.score14 = evalResult.score14;
            lec.verdict14 = evalResult.verdict;
            lec.score14Breakdown = evalResult.breakdown;
          } else {
            delete lec.score14;
            delete lec.verdict14;
            delete lec.score14CalculatedAt;
            delete lec.score14Breakdown;
          }
        }
      }
    });

    if (found) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return lectures;
  },

  // 4. [+ 재복습 등록] 원클릭 복제 기능
  registerReReviewLecture(lectureId) {
    const lectures = this.getLectures();
    const target = lectures.find(l => l.id === lectureId);
    if (!target) return null;

    const d = new Date();
    const todayStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

    // 제목 앞에 [재복습] 붙이기
    let baseTitle = target.title.trim();
    let newTitle = '';
    if (!baseTitle.startsWith('[재복습]')) {
      newTitle = `[재복습] ${baseTitle}`;
    } else {
      // 이미 [재복습]이 붙어있는 경우 [재복습 2회차] 등으로 깔끔하게 확장
      const roundMatch = baseTitle.match(/^\[재복습\s*(\d+)회차\]\s*(.*)$/);
      if (roundMatch) {
        const nextRound = parseInt(roundMatch[1], 10) + 1;
        newTitle = `[재복습 ${nextRound}회차] ${roundMatch[2]}`;
      } else {
        const pureTitle = baseTitle.replace(/^\[재복습\]\s*/, '');
        newTitle = `[재복습 2회차] ${pureTitle}`;
      }
    }

    // 원본 강의에 재복습 생성 플래그 기록
    target.hasReReviewRegistered = true;
    target.reReviewRegisteredAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));

    // 오늘 날짜를 기준으로 새로운 1-4-7-14-30 복습 스케줄 생성
    const newLec = this.addLecture(target.subject, newTitle, todayStr);
    return newLec;
  },

  // 하위 호환용 stubs (기존 수동 재복습 UI 삭제에 따른 안전 처리)
  getReReviewList() {
    return [];
  },

  toggleReReviewComplete(lectureId, reviewId) {
    return this.getLectures();
  },

  removeReReview(lectureId, reviewId) {
    return this.getLectures();
  },

  getReviewsForDate(dateStr) {
    if (!dateStr) {
      const d = new Date();
      dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    }
    const lectures = this.getLectures();
    const todaysReviews = [];
    
    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (rev.targetDate === dateStr) {
          todaysReviews.push({
            lectureId: lec.id,
            subject: lec.subject,
            title: lec.title,
            ...rev
          });
        }
      });
    });
    
    return todaysReviews;
  },

  postponeReview(lectureId, reviewId, days = 1) {
    const shiftDays = Number(days) || 1;
    const lectures = this.getLectures();
    lectures.forEach(lec => {
      if (lec.id === lectureId) {
        lec.reviews.forEach(rev => {
          if (rev.id === reviewId) {
            if (shiftDays > 0) {
              rev.targetDate = this.getDateAfterNonVacationDays(rev.targetDate, shiftDays);
            } else if (shiftDays < 0) {
              const prevDate = this.getNonVacationDayBefore(rev.targetDate, Math.abs(shiftDays));
              if (lec.dateAdded && prevDate < lec.dateAdded) {
                rev.targetDate = lec.dateAdded;
              } else {
                rev.targetDate = prevDate;
              }
            }
          }
        });
      }
    });
    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    this._dispatchSync();
  },

  moveAllOverdueToToday() {
    const todayStr = this._dateToStr(new Date());
    const adjustedTodayStr = this.getAdjustedTargetDate(todayStr);
    const lectures = this.getLectures();
    let count = 0;
    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && !rev.isSkipped && rev.targetDate < todayStr) {
          rev.targetDate = adjustedTodayStr;
          count++;
        }
      });
    });
    if (count > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return count;
  },

  distributeOverdueReviews(maxPerDay = 2) {
    const todayStr = this._dateToStr(new Date());
    const lectures = this.getLectures();
    
    // Collect all uncompleted (and non-skipped) overdue reviews
    const overdueList = [];
    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && !rev.isSkipped && rev.targetDate < todayStr) {
          overdueList.push(rev);
        }
      });
    });

    if (overdueList.length === 0) return 0;

    let currentStr = this.getAdjustedTargetDate(todayStr);
    let countInCurrentDay = 0;

    overdueList.forEach(rev => {
      if (countInCurrentDay >= maxPerDay) {
        currentStr = this.getDateAfterNonVacationDays(currentStr, 1);
        countInCurrentDay = 0;
      }

      rev.targetDate = currentStr;
      countInCurrentDay++;
    });

    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    this._dispatchSync();
    return overdueList.length;
  },

  // Aliases for overdue redistribution
  redistributeOverdueReviews(maxPerDay = 2) {
    return this.distributeOverdueReviews(maxPerDay);
  },

  redistributeOverdueReviewsSmart(maxPerDay = 3) {
    return this.smartEbbinghausRedistribute(maxPerDay);
  },

  moveOverdueReviewsToDate(dateStr) {
    return this.moveAllOverdueToToday();
  },

  reanchorEbbinghausFromToday(stagger = false) {
    const todayStr = new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    const lectures = this.getLectures();
    let resetCount = 0;

    lectures.forEach((lec, lecIdx) => {
      lec.reviews.sort((a, b) => a.dayOffset - b.dayOffset);
      const completedCount = lec.reviews.filter(r => r.isCompleted).length;

      lec.reviews.forEach((r, idx) => {
        const shouldBeCompleted = idx < completedCount;
        if (r.isCompleted !== shouldBeCompleted) {
          r.isCompleted = shouldBeCompleted;
          r.completedAt = shouldBeCompleted ? (r.completedAt || new Date().toISOString()) : null;
          resetCount++;
        }
      });

      const uncompleted = lec.reviews.filter(r => !r.isCompleted);
      if (uncompleted.length === 0) return;

      const baseStart = new Date(todayStr + 'T00:00:00');
      if (stagger) {
        baseStart.setDate(baseStart.getDate() + lecIdx);
      }

      const firstOffset = uncompleted[0].dayOffset;
      uncompleted.forEach(rev => {
        const relativeOffset = Math.max(0, rev.dayOffset - firstOffset);
        const targetDate = new Date(baseStart);
        targetDate.setDate(baseStart.getDate() + relativeOffset);
        
        const rawTargetStr = new Date(targetDate.getTime() - (targetDate.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
        const adjustedTargetStr = this.getAdjustedTargetDate(rawTargetStr);

        if (rev.targetDate !== adjustedTargetStr) {
          rev.targetDate = adjustedTargetStr;
          resetCount++;
        }
      });
    });

    if (resetCount > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return resetCount;
  },

  smartEbbinghausRedistribute(maxPerDay = 3) {
    const todayStr = this._dateToStr(new Date());
    const lectures = this.getLectures();
    let resetCount = 0;

    // ---- Step 1: Pull overdue reviews forward to today while STRICTLY PRESERVING relative 14714 offsets ----
    lectures.forEach(lec => {
      lec.reviews.sort((a, b) => a.dayOffset - b.dayOffset);
      const uncompleted = lec.reviews.filter(r => !r.isCompleted && !r.isSkipped);
      if (uncompleted.length === 0) return;

      const firstUncompleted = uncompleted[0];

      // Calculate ideal vacation-aware date for first uncompleted review
      let idealFirstDate = this.getTargetDateForReview(lec.dateAdded, firstUncompleted.dayOffset, lec.subject, isPatternReviewLecture(lec));
      let anchorDate = idealFirstDate < todayStr ? this.getAdjustedTargetDate(todayStr) : idealFirstDate;

      const effFirst = firstUncompleted.dayOffset === 1 ? 0 : firstUncompleted.dayOffset;

      uncompleted.forEach(rev => {
        // Gap in 14714 offset days from the first uncompleted review
        const effRev = rev.dayOffset === 1 ? 0 : rev.dayOffset;
        const gapOffset = effRev - effFirst;

        // Target date is `anchorDate` + `gapOffset` non-vacation days!
        // This guarantees that relative 14714 intervals (e.g. 7d -> 14d gap = 7 days) are 100% PRESERVED even when pulled forward!
        const targetDate = gapOffset === 0 ? anchorDate : this.getDateAfterNonVacationDays(anchorDate, gapOffset);

        if (rev.targetDate !== targetDate) {
          rev.targetDate = targetDate;
          resetCount++;
        }
      });
    });

    // ---- Step 2: Smooth daily load (max N per day, default 3) with subject & dayOffset diversity ----
    const uncompletedReviews = [];
    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && !rev.isSkipped) {
          uncompletedReviews.push({
            lecDateAdded: lec.dateAdded || '9999-12-31',
            lecId: lec.id,
            subject: lec.subject || '',
            rev: rev
          });
        }
      });
    });

    uncompletedReviews.sort((a, b) => {
      if (a.rev.targetDate !== b.rev.targetDate) {
        return a.rev.targetDate.localeCompare(b.rev.targetDate);
      }
      if (a.rev.dayOffset !== b.rev.dayOffset) {
        return a.rev.dayOffset - b.rev.dayOffset;
      }
      if (a.lecDateAdded !== b.lecDateAdded) {
        return a.lecDateAdded.localeCompare(b.lecDateAdded);
      }
      return a.lecId.localeCompare(b.lecId);
    });

    const dateCounts = {};
    const subOffsetCounts = {};
    const day30Counts = {};
    const subjectCounts = {};
    const lastAssignedForLec = {};

    const maxDay30PerDay = maxPerDay >= 4 ? 2 : 1;
    const maxSameSubjectPerDay = Math.max(2, Math.ceil(maxPerDay * 0.6));

    uncompletedReviews.forEach(item => {
      let targetStr = item.rev.targetDate;
      if (targetStr < todayStr) targetStr = this.getAdjustedTargetDate(todayStr);
      else targetStr = this.getAdjustedTargetDate(targetStr);

      // Ensure minimum 1 non-vacation day spacing from previous review of the SAME lecture
      if (lastAssignedForLec[item.lecId]) {
        const minNext = this.getDateAfterNonVacationDays(lastAssignedForLec[item.lecId], 1);
        if (targetStr < minNext) {
          targetStr = minNext;
        }
      }

      const subOffsetKey = `${item.subject}_${item.rev.dayOffset}`;
      let steps = 0;

      // Respect daily limit, same (subject + dayOffset) diversity, and 30일차 cap
      while (steps < 180) {
        const totalOnDay = dateCounts[targetStr] || 0;
        if (totalOnDay >= maxPerDay) {
          targetStr = this.getDateAfterNonVacationDays(targetStr, 1);
          steps++;
          continue;
        }

        const sameSubOffset = (subOffsetCounts[targetStr] && subOffsetCounts[targetStr][subOffsetKey]) || 0;
        const day30OnDay = day30Counts[targetStr] || 0;
        const sameSubOnDay = (subjectCounts[targetStr] && subjectCounts[targetStr][item.subject]) || 0;

        const violateSubOffset = steps < 90 ? sameSubOffset >= 1 : (steps < 140 ? sameSubOffset >= 2 : false);
        const violateDay30 = steps < 60 && item.rev.dayOffset === 30 && day30OnDay >= maxDay30PerDay;
        const violateSubjectCap = steps < 60 && maxPerDay >= 3 && sameSubOnDay >= maxSameSubjectPerDay;

        if (!violateSubOffset && !violateDay30 && !violateSubjectCap) {
          break;
        }

        targetStr = this.getDateAfterNonVacationDays(targetStr, 1);
        steps++;
      }

      if (item.rev.targetDate !== targetStr) {
        item.rev.targetDate = targetStr;
        resetCount++;
      }
      dateCounts[targetStr] = (dateCounts[targetStr] || 0) + 1;
      if (!subOffsetCounts[targetStr]) subOffsetCounts[targetStr] = {};
      subOffsetCounts[targetStr][subOffsetKey] = (subOffsetCounts[targetStr][subOffsetKey] || 0) + 1;
      if (item.rev.dayOffset === 30) {
        day30Counts[targetStr] = (day30Counts[targetStr] || 0) + 1;
      }
      if (!subjectCounts[targetStr]) subjectCounts[targetStr] = {};
      subjectCounts[targetStr][item.subject] = (subjectCounts[targetStr][item.subject] || 0) + 1;
      lastAssignedForLec[item.lecId] = targetStr;
    });

    if (resetCount > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return resetCount;
  },

  recalculateAllReviews() {
    const lectures = this.getLectures();
    const intervals = [1, 4, 7, 14, 30];
    let resetCount = 0;

    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        // PRESERVE completed reviews - never touch them
        if (rev.isCompleted) return;

        const offset = rev.dayOffset;
        if (!intervals.includes(offset)) return;

        // Calculate exact target date: 1일차 is 당일, 4/7/14/30 are non-vacation days from start date
        const pureTargetDate = this.getTargetDateForReview(lec.dateAdded, offset, lec.subject, isPatternReviewLecture(lec));

        if (rev.targetDate !== pureTargetDate) {
          rev.targetDate = pureTargetDate;
          resetCount++;
        }
      });
    });

    if (resetCount > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return resetCount;
  },

  // Auto-migrate uncompleted 1일차 reviews that were scheduled on next day to same day (당일 시작)
  // Gated with a one-time migration key so user manual +1 shifts are not repeatedly reset
  migrateReviewsToSameDay() {
    const MIGRATION_KEY = 'human_os_migrated_sameday_v1';
    try {
      if (localStorage.getItem(MIGRATION_KEY)) {
        return false;
      }
    } catch (e) {}

    const lectures = this.getLectures();
    let updated = false;

    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        // Only uncompleted 1일차 reviews that were scheduled on dateAdded + 1
        if (!rev.isCompleted && rev.dayOffset === 1) {
          const nextDayTarget = this.getDateAfterNonVacationDays(lec.dateAdded, 1);
          if (rev.targetDate === nextDayTarget) {
            rev.targetDate = this.getAdjustedTargetDate(lec.dateAdded);
            updated = true;
          }
        }
      });
    });

    if (updated) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    try {
      localStorage.setItem(MIGRATION_KEY, 'true');
    } catch (e) {}
    return updated;
  },

  shiftAllUpcomingReviews(days) {
    if (!days || days <= 0) return 0;
    const todayStr = new Date(new Date().getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    const lectures = this.getLectures();
    let count = 0;
    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && rev.targetDate >= todayStr) {
          const current = new Date(rev.targetDate);
          current.setDate(current.getDate() + days);
          rev.targetDate = new Date(current.getTime() - (current.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
          count++;
        }
      });
    });
    if (count > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
      this._dispatchSync();
    }
    return count;
  },

  getVacations() {
    const raw = localStorage.getItem(STORAGE_KEYS.VACATIONS);
    return safeParse(raw, []);
  },

  // 사유 불문 월간 단일 쿼터 (월 4회 한도)
  // 소급 적용 금지: countsTowardQuota === true인 항목만 쿼터 차감 (기존 11월 데이터는 0/4일에서 시작)
  getMonthlyVacationQuota(monthStr) {
    const targetMonth = monthStr || this._dateToStr(new Date()).substring(0, 7);
    const vacations = this.getVacations();
    
    let used = 0;
    vacations.forEach(vac => {
      if (vac.countsTowardQuota) {
        const s = new Date(vac.startDate + 'T00:00:00');
        const e = new Date((vac.endDate || vac.startDate) + 'T00:00:00');
        let cur = new Date(s);
        while (cur <= e) {
          const curMonth = this._dateToStr(cur).substring(0, 7);
          if (curMonth === targetMonth) {
            used++;
          }
          cur.setDate(cur.getDate() + 1);
        }
      }
    });

    const max = 4; // 월 4회(일) 한도
    const remaining = Math.max(0, max - used);
    return { max, used, remaining };
  },

  // 전날 밤 22:00 이전 사전 예약제: 가장 빠른 예약 가능 일자 반환
  // 현재 시각이 22:00 이상이면 내일(D+1)은 마감되었으므로 모레(D+2)부터 가능
  getEarliestVacationDate(now = new Date()) {
    const todayStr = this._dateToStr(now);
    const d = new Date(todayStr + 'T00:00:00');
    if (now.getHours() >= 22) {
      d.setDate(d.getDate() + 2);
    } else {
      d.setDate(d.getDate() + 1);
    }
    return this._dateToStr(d);
  },

  // 휴가 등록 가능 여부 및 사유 검증
  canRegisterVacation(startDate, endDate, now = new Date()) {
    if (!startDate || !endDate) {
      return { allowed: false, reason: '시작일과 종료일을 입력해주세요.' };
    }
    if (endDate < startDate) {
      return { allowed: false, reason: '종료일은 시작일보다 빠를 수 없습니다.' };
    }

    const todayStr = this._dateToStr(now);
    // 당일 휴가 원천 차단 (예외 없음): 오늘 및 과거 날짜 금지
    if (startDate <= todayStr) {
      return { allowed: false, reason: '당일 및 지난 날짜는 휴가를 등록할 수 없습니다. (당일 즉흥 휴가 원천 차단)' };
    }

    // 전날 밤 22:00 이전 사전 예약제 검증
    const startD = new Date(startDate + 'T00:00:00');
    const deadline = new Date(startD);
    deadline.setDate(deadline.getDate() - 1);
    deadline.setHours(22, 0, 0, 0);

    if (now.getTime() >= deadline.getTime()) {
      return {
        allowed: false,
        reason: `${startDate} 휴가는 전날(${this._dateToStr(deadline)}) 22:00 이전에만 사전 예약이 가능합니다.`
      };
    }

    // 사유 불문 월간 단일 쿼터 (월 4회 한도) 검증
    const endD = new Date(endDate + 'T00:00:00');
    const monthCounts = {};
    let cur = new Date(startD);
    while (cur <= endD) {
      const m = this._dateToStr(cur).substring(0, 7);
      monthCounts[m] = (monthCounts[m] || 0) + 1;
      cur.setDate(cur.getDate() + 1);
    }

    for (const [m, count] of Object.entries(monthCounts)) {
      const quota = this.getMonthlyVacationQuota(m);
      if (count > quota.remaining) {
        return {
          allowed: false,
          reason: `${m}월의 잔여 휴가(${quota.remaining}일)를 초과하여 등록할 수 없습니다. (신청: ${count}일, 한도: 월 4일)`
        };
      }
    }

    const diffTime = endD.getTime() - startD.getTime();
    const days = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return { allowed: true, days };
  },

  // 월간 당일 긴급휴가 사용 횟수 (월 2회, 1회당 1일 한정)
  getMonthlyEmergencyVacationCount(monthStr) {
    const targetMonth = monthStr || this._dateToStr(new Date()).substring(0, 7);
    const vacations = this.getVacations();
    return vacations.filter(vac =>
      vac.isEmergency === true &&
      typeof vac.startDate === 'string' &&
      vac.startDate.substring(0, 7) === targetMonth
    ).length;
  },

  // 당일 긴급휴가(오늘 하루만) 등록 가능 여부 검증
  canRegisterEmergencyVacation(now = new Date()) {
    const todayStr = this._dateToStr(now);
    const currentMonth = todayStr.substring(0, 7);

    if (this.isVacationDate(todayStr)) {
      return { allowed: false, reason: '오늘은 이미 휴가로 등록되어 있습니다.' };
    }

    if (this.getMonthlyEmergencyVacationCount(currentMonth) >= 2) {
      return {
        allowed: false,
        reason: `${currentMonth}월의 당일 긴급휴가(월 2회, 1일 한정)를 이미 모두 사용했습니다.`
      };
    }

    const quota = this.getMonthlyVacationQuota(currentMonth);
    if (quota.remaining < 1) {
      return {
        allowed: false,
        reason: `${currentMonth}월의 잔여 휴가(${quota.remaining}일)가 부족하여 당일 긴급휴가를 사용할 수 없습니다. (월 4일 한도)`
      };
    }

    return { allowed: true, date: todayStr, days: 1 };
  },

  // 휴가 등록 시 startDate 이상 미완료 복습을 days만큼 뒤로 이동하는 공통 헬퍼
  getCancellableVacationToday(date) {
    return this.getVacations().find(entry =>
      entry.reviewOnly && !isAnniversaryReservation(entry) && entry.startDate === date && Array.isArray(entry.reviewMoves));
  },

  getChristmasVacationPlan(date) {
    const vacations = this.getVacations();
    const missing = christmasVacationDates.filter(day => !vacations.some(entry =>
      entry.specialVacation === CHRISTMAS_VACATION_ID && coversVacationDate(entry,day)));
    if (!missing.length) return {reason:'5주년 특별휴가 등록 완료'};
    if (date > missing[0]) return {reason:'5주년 특별휴가는 시작일까지만 등록할 수 있어요.'};
    if (missing.some(day => vacations.some(entry => coversVacationDate(entry,day)))) {
      return {reason:'12월 24~25일에 이미 다른 휴가가 등록되어 있어요.'};
    }
    return {startDate:missing[0], endDate:missing.at(-1), days:missing.length};
  },

  getCancellableChristmasVacation(date) {
    return this.getVacations().find(entry => isAnniversaryReservation(entry) && date <= entry.startDate);
  },

  _saveVacationChange(vacations, lectures, changedReviews) {
    const previous = localStorage.getItem(STORAGE_KEYS.VACATIONS);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));
    try {
      if (changedReviews) localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    } catch (error) {
      if (previous === null) localStorage.removeItem(STORAGE_KEYS.VACATIONS);
      else localStorage.setItem(STORAGE_KEYS.VACATIONS, previous);
      throw error;
    }
    this._dispatchSync();
  },

  useVacationToday(now = new Date()) {
    const date = this._dateToStr(now);
    if (this.isVacationDate(date)) return { success: false, reason: '오늘은 이미 휴가일이에요.' };
    if (this.getMonthlyVacationQuota(date.slice(0, 7)).remaining === 0) {
      return { success: false, reason: '이번 달 휴가 4회를 모두 사용했어요.' };
    }
    return this._registerReviewVacation({id:'vac_today_' + date,startDate:date,endDate:date,days:1,countsTowardQuota:true},now);
  },

  reserveChristmasVacation(now = new Date()) {
    const plan = this.getChristmasVacationPlan(this._dateToStr(now));
    if (!plan.days) return {success:false, reason:plan.reason};
    return this._registerReviewVacation({...plan,id:anniversaryReservationPrefix + plan.startDate,
      countsTowardQuota:false,specialVacation:CHRISTMAS_VACATION_ID},now);
  },

  _registerReviewVacation(details, now) {
    const vacations = this.getVacations();
    const lectures = this.getLectures();
    const reviewMoves = [];
    for (const lecture of lectures) {
      for (const review of lecture.reviews) {
        if (review.isCompleted || review.isSkipped || !review.targetDate || review.targetDate < details.startDate) continue;
        const from = review.targetDate;
        const next = new Date(from + 'T00:00:00');
        next.setDate(next.getDate() + details.days);
        const to = this.getAdjustedTargetDate(this._dateToStr(next),vacations);
        reviewMoves.push({lectureId:lecture.id, reviewId:review.id, from, to});
        review.targetDate = to;
      }
    }
    const reservedAt = now.toISOString();
    const entry = {
      ...details, date:details.startDate, reservedAt, appliedAt:reservedAt, reviewOnly:true, reviewMoves,
    };
    this._saveVacationChange([entry, ...vacations], lectures, reviewMoves.length);
    return { success:true, date:details.startDate, days:details.days, count:reviewMoves.length };
  },

  cancelVacationToday(now = new Date()) {
    const date = this._dateToStr(now);
    const entry = this.getCancellableVacationToday(date);
    if (!entry) return { success: false, reason: '취소할 오늘 휴가가 없어요.' };
    return this._cancelReviewVacation(entry);
  },

  cancelChristmasVacation(now = new Date()) {
    const entry = this.getCancellableChristmasVacation(this._dateToStr(now));
    if (!entry) return {success:false,reason:'특별휴가는 예약한 기간의 시작일까지 취소할 수 있어요.'};
    return this._cancelReviewVacation(entry);
  },

  _cancelReviewVacation(entry) {
    const lectures = this.getLectures();
    const byId = new Map(lectures.map(lecture => [lecture.id, lecture]));
    let count = 0;
    for (const move of entry.reviewMoves) {
      const review = byId.get(move.lectureId)?.reviews.find(item => item.id === move.reviewId);
      if (!review || review.isCompleted || review.isSkipped || review.targetDate !== move.to) continue;
      review.targetDate = move.from;
      count++;
    }
    this._saveVacationChange(this.getVacations().filter(item => item.id !== entry.id), lectures, count);
    return { success: true, count };
  },

  _shiftUncompletedReviewsForVacation(startDate, days) {
    const lectures = this.getLectures();
    let count = 0;

    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        // 미완료 복습 중 휴가 시작일 이후에 예정된 복습만 정확히 휴가 일수(days)만큼 연기
        if (!rev.isCompleted && rev.targetDate >= startDate) {
          const d = new Date(rev.targetDate + 'T00:00:00');
          d.setDate(d.getDate() + days);
          let newDateStr = this._dateToStr(d);

          // 만약 이동한 날짜가 다른 기존 휴가 기간에 걸리면 다음 비휴가일로 보정
          newDateStr = this.getAdjustedTargetDate(newDateStr);

          rev.targetDate = newDateStr;
          count++;
        }
      });
    });

    if (count > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    }
    return count;
  },

  // 당일 긴급휴가(오늘 1일 한정) 등록
  addEmergencyVacation(reason = '', now = new Date()) {
    const check = this.canRegisterEmergencyVacation(now);
    if (!check.allowed) {
      return { success: false, reason: check.reason, days: 0, count: 0 };
    }

    const todayStr = check.date;
    const days = 1;
    const vacations = this.getVacations();
    const newVacation = {
      id: 'vac_emg_' + Date.now(),
      startDate: todayStr,
      endDate: todayStr,
      date: todayStr,
      days,
      reason: (reason || '').trim() || '당일 긴급휴가',
      isEmergency: true,
      appliedAt: now.toISOString(),
      reservedAt: now.toISOString(),
      countsTowardQuota: true
    };
    vacations.unshift(newVacation);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));

    const count = this._shiftUncompletedReviewsForVacation(todayStr, days);
    this._dispatchSync();
    return { success: true, days, count, date: todayStr };
  },

  // 잔여 휴가 차감 없는 오늘 1일 예외/병가 휴가 등록 (태블릿 등 UI에서 바로 처리)
  addNoQuotaVacation(reason = '', now = new Date()) {
    const todayStr = this._dateToStr(now);
    if (this.isVacationDate(todayStr)) {
      return { success: false, reason: '오늘은 이미 휴가로 등록되어 있습니다.', days: 0, count: 0 };
    }

    const days = 1;
    const vacations = this.getVacations();
    const newVacation = {
      id: 'vac_med_' + Date.now(),
      startDate: todayStr,
      endDate: todayStr,
      date: todayStr,
      days,
      reason: (reason || '').trim() || '컨디션 회복 (잔여 차감 없음)',
      isEmergency: false,
      appliedAt: now.toISOString(),
      reservedAt: now.toISOString(),
      countsTowardQuota: false
    };
    vacations.unshift(newVacation);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));

    const count = this._shiftUncompletedReviewsForVacation(todayStr, days);
    this._dispatchSync();
    return { success: true, days, count, date: todayStr };
  },

  addVacation(startDate, endDate, reason = '', now = new Date()) {
    if (!startDate || !endDate) return { success: false, reason: '시작일과 종료일을 입력해주세요.', days: 0, count: 0 };
    
    const check = this.canRegisterVacation(startDate, endDate, now);
    if (!check.allowed) {
      return { success: false, reason: check.reason, days: 0, count: 0 };
    }

    const start = new Date(startDate + 'T00:00:00');
    const end = new Date(endDate + 'T00:00:00');
    const diffTime = end.getTime() - start.getTime();
    const days = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

    // 1. Store the vacation period first
    const vacations = this.getVacations();
    const newVacation = {
      id: 'vac_' + Date.now(),
      startDate,
      endDate,
      date: startDate, // 스키마 필드명: date(휴가 해당일)
      days,
      reason: (reason || '').trim(),
      isEmergency: false,
      appliedAt: now.toISOString(),
      reservedAt: now.toISOString(), // 스키마 필드명: reservedAt (사전 예약 타임스탬프)
      countsTowardQuota: true // 스키마 필드명: countsTowardQuota (2026-11-21 이후 등록분은 true)
    };
    vacations.unshift(newVacation);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));

    // 2. Exactly shift all uncompleted reviews scheduled on or after startDate forward by `days` (하루면 1칸, 이틀이면 2칸)
    const count = this._shiftUncompletedReviewsForVacation(startDate, days);

    this._dispatchSync();
    return { success: true, days, count };
  },

  revertVacation(vacationId) {
    const vacations = this.getVacations();
    const vacIndex = vacations.findIndex(v => v.id === vacationId);
    if (vacIndex === -1) return { days: 0, count: 0 };

    const vac = vacations[vacIndex];
    const { startDate, days } = vac;

    // 1. Remove the vacation from the list
    vacations.splice(vacIndex, 1);
    localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify(vacations));

    // 2. Shift all uncompleted reviews backward by `days`
    //    휴가 등록 시 startDate 이상이던 복습들은 startDate + days 이상으로 이동했으므로,
    //    startDate + days 이상의 미완료 복습들을 정확히 days만큼 앞당김
    const thresholdDate = new Date(startDate + 'T00:00:00');
    thresholdDate.setDate(thresholdDate.getDate() + days);
    const thresholdStr = this._dateToStr(thresholdDate);

    const lectures = this.getLectures();
    let count = 0;

    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && rev.targetDate >= thresholdStr) {
          const d = new Date(rev.targetDate + 'T00:00:00');
          d.setDate(d.getDate() - days);
          let newDateStr = this._dateToStr(d);

          // 만약 앞당긴 날짜가 다른 잔여 휴가에 걸리면 비휴가일로 보정
          newDateStr = this.getAdjustedTargetDate(newDateStr);

          rev.targetDate = newDateStr;
          count++;
        }
      });
    });

    if (count > 0) {
      localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    }

    this._dispatchSync();
    return { days, count };
  },

  reset30DaysHibernationAndFreshStart() {
    const now = new Date();
    const todayStr = this._dateToStr(now);
    
    const d30 = new Date(now);
    d30.setDate(d30.getDate() - 30);
    const startStr = this._dateToStr(d30);
    
    const dYesterday = new Date(now);
    dYesterday.setDate(dYesterday.getDate() - 1);
    const endStr = this._dateToStr(dYesterday);

    this.addVacation(startStr, endStr);
    const resetCount = this.smartEbbinghausRedistribute(3);

    return { days: 30, resetCount };
  },

  resetOverdueAndStartFreshFromToday() {
    const todayStr = this._dateToStr(new Date());
    const lectures = this.getLectures();
    let resetCount = 0;

    lectures.forEach(lec => {
      lec.reviews.forEach(rev => {
        if (!rev.isCompleted && !rev.isSkipped && rev.targetDate < todayStr) {
          rev.targetDate = todayStr;
          resetCount++;
        }
      });
    });

    this.smartEbbinghausRedistribute(2);
    return resetCount;
  },

  clearAllOverdueReviewsAndStartPure() {
    const todayStr = this._dateToStr(new Date());
    const lectures = this.getLectures();
    let removedCount = 0;

    lectures.forEach(lec => {
      const beforeCount = lec.reviews.length;
      lec.reviews = lec.reviews.filter(rev => rev.isCompleted || rev.targetDate >= todayStr);
      removedCount += (beforeCount - lec.reviews.length);
    });

    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(lectures));
    this._dispatchSync();
    return removedCount;
  },

  getNonVacationDayBefore(dateStr, days = 1) {
    const current = new Date(dateStr + 'T00:00:00');
    let counted = 0;
    let safety = 0;
    while (counted < days && safety < 730) {
      current.setDate(current.getDate() - 1);
      const str = this._dateToStr(current);
      if (!this.isVacationDate(str)) {
        counted++;
      }
      safety++;
    }
    return this._dateToStr(current);
  },

  /**
   * Generates a curriculum review schedule with intelligent smoothing and daily review cap
   */
  generateCurriculumSchedule({
    subject = '재무',
    totalLectures = 54,
    chunkSize = 3,
    perDay = 2,
    intervals = [1, 4, 7, 14, 30],
    startToday = true,
    maxReviewsPerDay = 2
  } = {}) {
    const todayStr = this._dateToStr(new Date());

    // Build chunks/units
    const units = [];
    for (let i = 1; i <= totalLectures; i += chunkSize) {
      const end = Math.min(i + chunkSize - 1, totalLectures);
      const title = i === end ? `${i}강` : `${i}~${end}강`;
      units.push({ start: i, end, title });
    }

    const startDayBaseOffset = startToday ? 0 : 1;
    const baseRef = todayStr;

    // Create tasks for all units and milestones
    const allTasks = [];
    units.forEach((unit, unitIdx) => {
      const studyDayOffset = startDayBaseOffset + Math.floor(unitIdx / perDay);
      intervals.forEach((intervalOffset, mIdx) => {
        // 1일차 복습 (intervalOffset === 1) is same day as study (idealDayOffset = studyDayOffset)
        // Subsequent reviews (4, 7, 14, 30) are studyDayOffset + intervalOffset
        const idealDayOffset = intervalOffset === 1 ? studyDayOffset : studyDayOffset + intervalOffset;
        allTasks.push({
          unitIdx,
          unitTitle: unit.title,
          milestone: mIdx + 1,
          intervalOffset,
          studyDayOffset,
          idealDayOffset
        });
      });
    });

    // Sort tasks: prioritize ideal day, then milestone (1st round first), then unit index
    allTasks.sort((a, b) => {
      if (a.idealDayOffset !== b.idealDayOffset) return a.idealDayOffset - b.idealDayOffset;
      if (a.milestone !== b.milestone) return a.milestone - b.milestone;
      return a.unitIdx - b.unitIdx;
    });

    const dayCounts = {};
    const lastUnitAssignedDay = {};
    const assignedReviews = {};
    const scheduleByDate = {}; // dateStr -> array of { title, milestone, dayOffset }

    allTasks.forEach(task => {
      let candidateDayOffset = Math.max(task.idealDayOffset, 0);
      const prevMilestoneDay = lastUnitAssignedDay[task.unitIdx];
      if (prevMilestoneDay !== undefined && candidateDayOffset <= prevMilestoneDay) {
        candidateDayOffset = prevMilestoneDay + 1;
      }

      // Smooth forward while count >= maxReviewsPerDay
      while ((dayCounts[candidateDayOffset] || 0) >= maxReviewsPerDay) {
        candidateDayOffset++;
      }

      dayCounts[candidateDayOffset] = (dayCounts[candidateDayOffset] || 0) + 1;
      lastUnitAssignedDay[task.unitIdx] = candidateDayOffset;

      const targetDateStr = candidateDayOffset === 0
        ? this.getAdjustedTargetDate(baseRef)
        : this.getDateAfterNonVacationDays(baseRef, candidateDayOffset);

      if (!assignedReviews[task.unitIdx]) {
        assignedReviews[task.unitIdx] = [];
      }

      assignedReviews[task.unitIdx].push({
        id: `rev_${Date.now()}_${task.unitIdx}_${task.milestone}_${Math.random().toString(36).substring(2, 6)}`,
        dayOffset: task.intervalOffset,
        milestone: task.milestone,
        targetDate: targetDateStr,
        isCompleted: false,
        completedAt: null
      });

      if (!scheduleByDate[targetDateStr]) {
        scheduleByDate[targetDateStr] = [];
      }
      scheduleByDate[targetDateStr].push({
        subject: subject,
        unitTitle: task.unitTitle,
        milestone: task.milestone,
        dayOffset: task.intervalOffset
      });
    });

    const newLectures = units.map((unit, unitIdx) => {
      const studyDayOffset = startDayBaseOffset + Math.floor(unitIdx / perDay);
      const displayDateStr = studyDayOffset === 0
        ? this.getAdjustedTargetDate(todayStr)
        : this.getDateAfterNonVacationDays(todayStr, studyDayOffset);

      const unitReviews = (assignedReviews[unitIdx] || []).sort((a, b) => a.milestone - b.milestone);

      return {
        id: `lec_${Date.now()}_${unitIdx}_${Math.random().toString(36).substring(2, 6)}`,
        dateAdded: displayDateStr,
        registeredAt: new Date().toISOString(),
        scoringEnabled: this.isSubjectScoringEnabled(subject),
        subject: subject,
        title: unit.title,
        reviews: unitReviews
      };
    });

    const dates = Object.keys(scheduleByDate).sort();

    return {
      units,
      newLectures,
      scheduleByDate,
      dates,
      totalUnits: units.length,
      totalReviews: allTasks.length,
      totalDays: dates.length
    };
  },

  initializeCurriculumReview(options = {}) {
    const { mode = 'replace_all', subject = '재무' } = options;
    let lectures = this.getLectures();

    if (mode === 'replace_all') {
      lectures = [];
    } else if (mode === 'replace_subject') {
      lectures = lectures.filter(l => l.subject !== subject);
    }

    const { newLectures } = this.generateCurriculumSchedule(options);
    const combined = [...lectures, ...newLectures];
    localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify(combined));
    this._dispatchSync();
    return newLectures.length;
  }
};

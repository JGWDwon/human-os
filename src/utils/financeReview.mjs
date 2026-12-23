export const FINANCE_DAYS = [1, 4, 7, 14, 30];
export const MARKS = ['○', '△', '×', '—'];
export const PROGRESS = ['미진입', '진행 중', '완료'];
export const OBJECTIVE_PROGRESS = ['미진입', '홀수 완료', '짝수 완료'];
export const FINANCE_KEY = 'human_os_finance_reviews_v1';
export const FOCUS_KEY = 'human_os_timer_state_v1';
export const FINANCE_EVENT = 'finance-reviews-updated';
const minutes = {1: 60, 4: 120, 7: 60, 14: 45, 30: 30};
export const isFinance = subject => subject === '재무';
export const PATTERN_SUBJECTS = ['재무', '원가'];
export const isPatternReviewSubject = subject => PATTERN_SUBJECTS.includes(subject);
// Cost schedules created before the dedicated review feature retain their original workflow.
export const isPatternReviewLecture = lecture => Boolean(lecture &&
  (isFinance(lecture.subject) || (lecture.subject === '원가' && lecture.reviewMode === 'pattern')));

export function registeredPatternNumbers(lectures, records, subject) {
  const lectureIds = new Set(lectures.filter(lecture =>
    lecture.subject === subject && isPatternReviewLecture(lecture)).map(lecture => lecture.id));
  return new Set(records.filter(record => lectureIds.has(record.id))
    .flatMap(record => record.patterns.filter(pattern => !pattern.archived).map(pattern => Number(pattern.number))));
}

export function availablePatternCatalog(catalog, registeredNumbers) {
  return Object.fromEntries(Object.entries(catalog).map(([chapter, patterns]) => [
    chapter, Object.fromEntries(Object.entries(patterns).filter(([number]) => !registeredNumbers.has(Number(number))))
  ]).filter(([, patterns]) => Object.keys(patterns).length));
}
export const baseMs = day => minutes[day] * 60000;
export const newTimer = (day, subject) => {
  const targetMs = isFinance(subject) ? 0 : baseMs(day);
  return {status:'idle', targetMs, left:targetMs, spent:0, since:null, until:null};
};
const newProgress = () => ({objective:'미진입', advanced:'미진입'});
export const newFinance = lecture => ({id:lecture.id, title:lecture.title, subject:lecture.subject, patterns:[], rounds:{}, progress:newProgress()});
export const newPattern = (chapter, number, name, questionCount = 2) => ({
  id:crypto.randomUUID(), chapter, number, name, archived:false,
  questionCount:questionCount === 3 ? 3 : 2,
  held:false, objectivePassed:false, advancedPassed:false, corrections:false, ...newProgress()
});
export const newRound = (day, subject) => ({day, marks:{}, binder:false, completedAt:null, timer:newTimer(day,subject)});
export const patternQuestionCount = pattern => pattern?.questionCount === 3 ? 3 : 2;
export const blankMarks = (count = 2) => Array.from({length:count}, () => null);
export const marksForPattern = (round, pattern) => Array.from({length:patternQuestionCount(pattern)}, (_,index) => round?.marks[pattern.id]?.[index] ?? null);
export const patternMarked = (round, pattern) => marksForPattern(round, pattern).every(Boolean);
const clean = (round, pattern) => marksForPattern(round, pattern).every(mark => mark === '○');

// The old fields were lifetime textbook progress, with no per-round timestamps.
export function objectiveStatus(record, round, pattern) {
  if (round.day === 1) return {value:'미진입', source:'day1'};
  const saved = round.objectiveProgress?.[pattern.id];
  if (saved !== undefined) return {value:saved, source:'saved'};
  const previous = Object.values(record.rounds).filter(item => item.day < round.day &&
    item.objectiveProgress?.[pattern.id] !== undefined).sort((a,b) => b.day-a.day)[0];
  if (previous) return {value:previous.objectiveProgress[pattern.id], source:'inherited'};
  if (pattern.objective === '완료') return {value:'짝수 완료', source:'legacy'};
  if (pattern.objective === '진행 중') return {value:'', source:'legacy'};
  return {value:'미진입', source:'default'};
}

export function setObjectiveStatus(record, round, pattern, value) {
  if (round.day === 1 || !OBJECTIVE_PROGRESS.includes(value)) return false;
  (round.objectiveProgress ??= {})[pattern.id] = value;
  if (value !== '미진입') pattern.objectivePassed = true;
  return true;
}

export function saveObjectiveStatuses(record, round) {
  if (round.day === 1) return;
  for (const pattern of record.patterns.filter(item => !item.archived)) {
    const {value} = objectiveStatus(record,round,pattern);
    // Ambiguous historic progress remains unclassified until the user chooses.
    if (value) (round.objectiveProgress ??= {})[pattern.id] = value;
  }
}

export function objectiveChecklist(record, round, pattern) {
  const {value} = objectiveStatus(record,round,pattern);
  const recorded = day => {
    if (day > round.day) return undefined;
    const item = day === round.day ? round : Object.values(record.rounds).find(saved => saved.day === day);
    return item?.objectiveChecks?.[pattern.id];
  };
  return {
    even: recorded(4) ?? value === '짝수 완료',
    odd: recorded(7) ?? (value === '홀수 완료' || value === '짝수 완료'),
  };
}

export function setObjectiveCheck(round, pattern, checked) {
  if (![4,7].includes(round.day) || typeof checked !== 'boolean') return false;
  (round.objectiveChecks ??= {})[pattern.id] = checked;
  if (checked) pattern.objectivePassed = true;
  return true;
}

export function canRemoveThirdQuestion(record, pattern) {
  return patternQuestionCount(pattern) === 3 && Object.values(record.rounds)
    .every(round => !round.marks[pattern.id]?.[2]);
}

export function setPatternQuestionCount(record, pattern, count) {
  if (![2,3].includes(count) || (count === 2 && !canRemoveThirdQuestion(record,pattern))) return false;
  pattern.questionCount = count;
  if (count === 2) {
    for (const round of Object.values(record.rounds)) {
      if (round.marks[pattern.id]?.length > 2) round.marks[pattern.id] = round.marks[pattern.id].slice(0,2);
    }
  }
  return true;
}

// A mark records the outcome of that attempt. A hold records current mastery.
export function eligibility(record, round, pattern, subject = record.subject) {
  const current = marksForPattern(round,pattern);
  const previousDay = FINANCE_DAYS[FINANCE_DAYS.indexOf(round.day) - 1];
  const previous = Object.values(record.rounds)
    .filter(item => item.day === previousDay && item.completedAt)
    .sort((a,b) => b.completedAt.localeCompare(a.completedAt))[0];
  const currentVerified = current.every(mark => mark === '○' || mark === '△');
  const objective = round.day >= 4 && (pattern.objectivePassed || currentVerified);
  const advanced = round.day >= 14 && (
    pattern.advancedPassed || (clean(round,pattern) && clean(previous,pattern) &&
      (isFinance(subject) ? Object.values(objectiveChecklist(record,round,pattern)).every(Boolean) : pattern.objective === '완료') && pattern.corrections)
  );
  return {objective: !pattern.held && objective, advanced: !pattern.held && advanced};
}

export function readFinance() {
  try {
    const records = JSON.parse(localStorage.getItem(FINANCE_KEY) || '[]');
    if (!Array.isArray(records)) return [];
    for (const record of records) for (const round of Object.values(record.rounds)) {
      if (round.completedAt || (isFinance(record.subject) ? round.timer.targetMs === 0 : round.timer.targetMs !== undefined)) continue;
      const targetMs = isFinance(record.subject) ? 0 : baseMs(round.day);
      const left = Math.max(0, targetMs - round.timer.spent);
      round.timer = {...round.timer, targetMs, left,
        status:round.timer.status === 'expired' && (targetMs === 0 || left > 0) ? 'manual' : round.timer.status};
    }
    return records;
  } catch { return []; }
}
export function writeFinance(records) {
  if (records.length) localStorage.setItem(FINANCE_KEY, JSON.stringify(records));
  else localStorage.removeItem(FINANCE_KEY);
  window.dispatchEvent(new Event(FINANCE_EVENT));
}
export function updateFinance(lecture, change) {
  const records = readFinance();
  const index = records.findIndex(item => item.id === lecture.id);
  const next = change(index < 0 ? newFinance(lecture) : records[index]);
  if (isFinance(lecture.subject)) next.subject ??= lecture.subject;
  if (index < 0) records.push(next);
  else records[index] = next;
  writeFinance(records);
  return next;
}
export function readFocus() {
  try { return JSON.parse(localStorage.getItem(FOCUS_KEY) || 'null'); }
  catch { return null; }
}
export const focusEnd = (focus, now) =>
  focus?.isRunning && focus.mode !== 'break' && focus.endTime > now ? focus.endTime : null;

export const isLinkedFocus = (focus, lectureId, reviewId) =>
  focus?.financeSession?.lectureId === lectureId && focus.financeSession.reviewId === reviewId;

export function financeCompletionSoundOwner(focus, lectureId, reviewId, finishedAt, recent) {
  if (isLinkedFocus(focus,lectureId,reviewId) && focus.isRunning && focus.endTime <= finishedAt + 1000) return 'timer';
  if (recent?.lectureId === lectureId && recent.reviewId === reviewId &&
      finishedAt >= recent.at && finishedAt - recent.at < 2500) return 'recent';
  return 'review';
}

export function advanceTimer(timer, focus, now) {
  if (timer.status !== 'armed') return timer;
  const {left, spent, since, until} = timer;
  if (since !== null && focusEnd(focus,now) === until) return timer;
  const elapsed = since === null ? 0 : Math.max(0, Math.min(now,until) - since);
  return {...timer, status:timer.targetMs === 0 || left > elapsed ? 'manual' : 'expired', left:Math.max(0,left-elapsed),
    spent:spent+elapsed, since:null, until:null};
}

export function actualFocus(timer, now) {
  return timer.spent + (timer.since === null ? 0 : Math.max(0, Math.min(now,timer.until) - timer.since));
}

export function remaining(timer, now) {
  return Math.max(0, timer.left - (timer.since === null ? 0 : Math.max(0, Math.min(now, timer.until) - timer.since)));
}

export function setTimerAction(timer, action, day, focus, now, subject) {
  const next = advanceTimer(timer, focus, now);
  const left = remaining(next, now);
  const stopped = {...next, left, spent:actualFocus(next,now), since:null, until:null};
  if (action === 'reset') return newTimer(day,subject);
  if (action === 'finish') return {...stopped, status:next.status === 'expired' ? 'expired' : 'finished'};
  if (action === 'pause' && next.status !== 'finished') return {...stopped, status:next.targetMs === 0 || left > 0 ? 'manual' : 'expired'};
  return next;
}

export function reconcileFinanceTimers(focus = readFocus(), now = Date.now()) {
  const records = readFinance();
  let changed = false;
  for (const record of records) {
    for (const [reviewId, round] of Object.entries(record.rounds)) {
      const matching = !focus?.financeSession || isLinkedFocus(focus, record.id, reviewId);
      const timer = advanceTimer(round.timer, matching ? focus : null, now);
      if (timer !== round.timer) { round.timer = timer; changed = true; }
    }
  }
  if (changed) writeFinance(records);
}

export function writeFocusState(state, now = Date.now()) {
  localStorage.setItem(FOCUS_KEY, JSON.stringify(state));
  try { reconcileFinanceTimers(state, now); } catch (error) { console.error('Finance timer sync failed', error); }
  window.dispatchEvent(new Event(FINANCE_EVENT));
}

export function financeResumeTarget(lectures, previous, now = Date.now(), subject = null) {
  const focus = readFocus();
  const active = focusEnd(focus,now) ? focus.financeSession : null;
  const finance = readFinance();
  const lookup = (target, allowUnstarted = false) => {
    if (!target) return null;
    const lecture = lectures.find(item => item.id === target.lectureId && isPatternReviewLecture(item) &&
      (!subject || item.subject === subject));
    const review = lecture?.reviews.find(item => item.id === target.reviewId);
    const round = finance.find(item => item.id === lecture?.id)?.rounds[review?.id];
    if (!review || review.isCompleted || review.isSkipped || round?.completedAt) return null;
    if (!allowUnstarted && (!round || !actualFocus(round.timer,now))) return null;
    return {lectureId:lecture.id, reviewId:review.id, title:lecture.title, subject:lecture.subject,
      day:review.dayOffset, date:review.targetDate, left:isFinance(lecture.subject) ? 0 : round ? remaining(round.timer,now) : baseMs(review.dayOffset),
      active:active?.lectureId === lecture.id && active.reviewId === review.id};
  };
  return lookup(active,true) || lookup(previous,true) || finance.toReversed().flatMap(record =>
    Object.keys(record.rounds).reverse().map(reviewId => lookup({lectureId:record.id,reviewId})))
    .find(Boolean) || null;
}

export function startFinanceFocus(lecture, review, focusDurationMs, now = Date.now()) {
  const previous = readFocus();
  if (focusEnd(previous,now)) return {error:'진행 중인 뽀모도로를 먼저 종료해 주세요.'};
  const records = readFinance();
  let record = records.find(item => item.id === lecture.id);
  if (!record) { record = newFinance(lecture); records.push(record); }
  if (isFinance(lecture.subject)) record.subject ??= lecture.subject;
  const round = record.rounds[review.id] ??= newRound(review.dayOffset,lecture.subject);
  if (round.completedAt || review.isCompleted) return {error:'이미 완료한 복습입니다.'};
  for (const item of records) for (const saved of Object.values(item.rounds)) {
    saved.timer = advanceTimer(saved.timer, null, now);
  }
  const durationMs = focusDurationMs;
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return {error:'집중 시간을 확인해 주세요.'};
  }
  const duration = Math.ceil(durationMs / 1000);
  const endTime = now + durationMs;
  round.timer.cycle ??= crypto.randomUUID();
  const state = {isRunning:true, isPaused:false, endTime, duration, timeLeft:duration,
    currentSubject:lecture.subject, currentActivityType:'review', isCircuitBreaker:false,
    financeSession:{cycle:round.timer.cycle, sessionId:crypto.randomUUID(), lectureId:lecture.id, reviewId:review.id, startedAt:now}};
  round.timer = {...round.timer, status:'armed', since:now, until:endTime};
  const previousFinance = localStorage.getItem(FINANCE_KEY);
  localStorage.setItem(FINANCE_KEY,JSON.stringify(records));
  try {
    localStorage.setItem(FOCUS_KEY,JSON.stringify(state));
  } catch (error) {
    if (previousFinance === null) localStorage.removeItem(FINANCE_KEY);
    else localStorage.setItem(FINANCE_KEY,previousFinance);
    throw error;
  }
  window.dispatchEvent(new Event(FINANCE_EVENT));
  return {state};
}

export function undoFinanceFocus(link) {
  if (!link?.cycle || !Number.isFinite(link.elapsedMs) || link.elapsedMs <= 0) return;
  const records = readFinance();
  const round = records.find(r => r.id === link.lectureId)?.rounds[link.reviewId];
  if (round?.timer?.cycle !== link.cycle) return;
  const timer = round.timer;
  const delta = Math.min(timer.spent, link.elapsedMs);
  timer.spent -= delta;
  timer.left = Math.max(0, (timer.targetMs ?? (timer.left + timer.spent + delta)) - timer.spent);
  if (!round.completedAt && timer.status === 'expired' && timer.left > 0) timer.status = 'manual';
  writeFinance(records);
}

export function changeFinanceTimer(lecture, review, action, now = Date.now()) {
  updateFinance(lecture,item => {
    const round = item.rounds[review.id] ??= newRound(review.dayOffset,lecture.subject);
    if (!round.completedAt) round.timer = setTimerAction(round.timer,action,round.day,readFocus(),now,lecture.subject);
    return item;
  });
}

const object = value => value && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string';
const time = value => Number.isFinite(value) && value >= 0;
const date = value => value === null || (text(value) && Number.isFinite(Date.parse(value)));
const flag = value => typeof value === 'boolean';
const validProgress = value => PROGRESS.includes(value.objective) && PROGRESS.includes(value.advanced);
export function validFinanceBackup(records) {
  return Array.isArray(records) && new Set(records.map(r => r?.id)).size === records.length &&
    records.every(record => object(record) && text(record.id) && text(record.title) &&
      object(record.progress) && validProgress(record.progress) && Array.isArray(record.patterns) &&
      new Set(record.patterns.map(p => p?.id)).size === record.patterns.length &&
      record.patterns.every(p => object(p) && ['id','chapter','number','name'].every(k => text(p[k])) &&
        (p.questionCount === undefined || [2,3].includes(p.questionCount)) &&
        ['archived','held','objectivePassed','advancedPassed','corrections'].every(k => flag(p[k])) && validProgress(p)) &&
      object(record.rounds) && Object.values(record.rounds).every(round => object(round) &&
        FINANCE_DAYS.includes(round.day) && flag(round.binder) && date(round.completedAt) &&
        (round.objectiveProgress === undefined || (round.day !== 1 && object(round.objectiveProgress) &&
          Object.entries(round.objectiveProgress).every(([id,value]) => record.patterns.some(p => p.id === id) && OBJECTIVE_PROGRESS.includes(value)))) &&
        (round.objectiveChecks === undefined || ([4,7].includes(round.day) && object(round.objectiveChecks) &&
          Object.entries(round.objectiveChecks).every(([id,value]) => record.patterns.some(p => p.id === id) && flag(value)))) &&
        object(round.marks) && Object.entries(round.marks).every(([id, marks]) => record.patterns.some(p => p.id === id &&
          Array.isArray(marks) && [2,3].includes(marks.length) && marks.length <= patternQuestionCount(p) && marks.every(m => m === null || MARKS.includes(m)))) &&
        object(round.timer) && ['idle','armed','manual','finished','expired'].includes(round.timer.status) &&
        (round.timer.cycle === undefined || text(round.timer.cycle)) && (round.timer.targetMs === undefined || time(round.timer.targetMs)) && time(round.timer.left) && time(round.timer.spent) && [round.timer.since,round.timer.until].every(t => t === null || time(t))
      ));
}

export function financeBackup() {
  const now = Date.now();
  const focus = readFocus();
  return readFinance().map(record => {
    for (const round of Object.values(record.rounds)) {
      const timer = advanceTimer(round.timer, focus, now);
      round.timer = timer.status === 'armed' ? setTimerAction(timer,'pause',round.day,focus,now) : timer;
    }
    return record;
  });
}

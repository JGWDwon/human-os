import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen } from 'lucide-react';
import {
  actualFocus, availablePatternCatalog, baseMs, canRemoveThirdQuestion, changeFinanceTimer, eligibility, FINANCE_DAYS, FINANCE_EVENT, focusEnd, isLinkedFocus, MARKS,
  marksForPattern, patternMarked, patternQuestionCount, setPatternQuestionCount,
  newFinance, newPattern, newRound, objectiveChecklist, PROGRESS, readFinance, readFocus, reconcileFinanceTimers,
  registeredPatternNumbers, remaining, setObjectiveCheck, setTimerAction, updateFinance,
} from '../utils/financeReview.mjs';
import { storage } from '../utils/storage';
import { catalog as financeCatalog } from '../utils/financeCatalog.mjs';
import { costCatalog } from '../utils/costCatalog.mjs';
import FinanceGuide from './FinanceGuide';

const lessons = {
  1:'등록한 패턴기출을 모두 해설 없이 손으로 풀어요. 오늘은 바인더, 객관식, 2차 연습서를 시작하지 않아요.',
  4:'패턴기출을 모두 다시 풀고, 혼자 풀 수 있는 패턴은 객관식 교재에서 해당 문제를 풀고 ○·△·×를 표시해요.',
  7:'지난 패턴기출 ○는 패턴을 떠올리고 △·×·—는 손으로 다시 풀어요. 객관식은 교재의 △·×만 다시 풀어요. 패턴기출 15분, 객관식 45분이 기본이에요.',
  14:'지난 패턴기출 ○는 바인더를 덮고 3분 안에 패턴을 떠올리고 △·×·—는 다시 풀어요. 객관식은 교재의 ×만 다시 풀어요.',
  30:'Day 14처럼 패턴을 확인해요. 아직 혼자 못 푸는 패턴기출은 다음 복습에 남겨요.',
};
const labels = {idle:'시작 전', armed:'집중 대기', manual:'일시정지 · 이어하기 가능', finished:'집중 종료 · 풀이 기록 미제출', expired:'목표 시간 도달 · 이어하기 가능'};
const fmt = (ms, elapsed=false) => {
  const sec = elapsed ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
  return String(Math.floor(sec / 60)).padStart(2,'0') + ':' + String(sec % 60).padStart(2,'0');
};
const emptyPattern = {chapter:'', number:'', questionCount:2};
const btn = 'btn btn-secondary';
const savedProgress = {'미진입':'아직 시작 안 함', '진행 중':'풀던 부분이 있음', '완료':'끝까지 풀었음'};

export default function FinanceReview({lecture, initialReviewId, onClose, onHome, onSelectRound, onOpenRound, onStart, onStop, onReset, onComplete}) {
  const subject = lecture.subject;
  const financial = subject === '재무';
  const catalog = subject === '원가' ? costCatalog : financeCatalog;
  const [reviewId,setReviewId] = useState(initialReviewId);
  const [now,setNow] = useState(Date.now);
  const [,setRevision] = useState(0);
  const [guide,setGuide] = useState(null);
  const guideHeading = useRef(null);
  const [form,setForm] = useState(emptyPattern);
  const [resetId,setResetId] = useState(null);
  const [notice,setNotice] = useState('');
  const review = lecture.reviews.find(item => item.id === reviewId);
  const records = readFinance();
  const lectures = storage.getLectures();
  const record = records.find(item => item.id === lecture.id) || newFinance(lecture);
  const registeredNumbers = registeredPatternNumbers(lectures,records,subject);
  const availableCatalog = availablePatternCatalog(catalog,registeredNumbers);
  const selectedChapter = availableCatalog[form.chapter] ? form.chapter : '';
  const selectedName = availableCatalog[selectedChapter]?.[form.number] || '';
  const round = review && (record.rounds[reviewId] || newRound(review.dayOffset,subject));
  const focus = readFocus();
  const done = Boolean(round?.completedAt || review?.isCompleted);
  const activeFocus = focusEnd(focus,now) && focus?.financeSession;
  const activeLecture = activeFocus ? lectures.find(item => item.id === activeFocus.lectureId) : undefined;
  const activeReview = activeLecture?.reviews.find(item => item.id === activeFocus.reviewId);
  const linked = focusEnd(focus,now) && isLinkedFocus(focus,lecture.id,reviewId);
  const focusLeft = linked ? Math.max(0,focus.endTime-now) : 0;
  const activePatterns = record.patterns.filter(p => !p.archived);
  const remainingMs = round ? remaining(round.timer, now) : 0;
  const actualMs = round ? actualFocus(round.timer, now) : 0;
  const targetMs = round ? round.timer.targetMs ?? (done ? round.timer.left + round.timer.spent : baseMs(round.day)) : 0;
  const overtimeMs = Math.max(0, actualMs - targetMs);
  const objectiveCount = activePatterns.filter(pattern => {
    if (!financial) return pattern.objective === '완료';
    if (!round) return false;
    const {even,odd} = objectiveChecklist(record,round,pattern);
    return round.day === 4 ? even : round.day === 7 ? odd : even && odd;
  }).length;
  const canSubmit = activePatterns.length > 0 && activePatterns.every(p => patternMarked(round,p));

  useEffect(() => {
    const update = () => { setNow(Date.now()); setRevision(value => value + 1); };
    const tick = () => { reconcileFinanceTimers(); setNow(Date.now()); };
    window.addEventListener(FINANCE_EVENT, update);
    window.addEventListener('storage', update);
    document.addEventListener('visibilitychange', tick);
    const interval = setInterval(tick, 300);
    tick();
    return () => {
      clearInterval(interval);
      window.removeEventListener(FINANCE_EVENT, update);
      window.removeEventListener('storage', update);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  if (!review) return null;
  const apply = change => {
    try {
      updateFinance(lecture, item => {
        const current = item.rounds[reviewId] ??= newRound(review.dayOffset,subject);
        change(item, current);
        return item;
      });
      setNotice('');
      return true;
    } catch {
      setNotice('저장하지 못했습니다. 저장공간을 확인하고 다시 시도해 주세요.');
    }
  };
  const patchPattern = (id, patch) => apply(item => {
    const pattern = item.patterns.find(p => p.id === id);
    if (pattern && !pattern.archived) Object.assign(pattern, patch);
  });
  const mark = (patternId, question, value) => apply((item, current) => {
    const pattern = item.patterns.find(p => p.id === patternId && !p.archived);
    if (current.completedAt || !pattern || question >= patternQuestionCount(pattern)) return;
    const values = current.marks[patternId] = marksForPattern(current,pattern);
    values[question] = value || null;
  });
  const add = event => {
    event.preventDefault();
    if (!selectedName) return;
    const latest = readFinance();
    const latestNumbers = registeredPatternNumbers(storage.getLectures(),latest,subject);
    if (latestNumbers.has(Number(form.number))) {
      setForm(emptyPattern);
      setNotice('이미 등록된 패턴이에요.');
      return;
    }
    const existing = latest.find(item => item.id === lecture.id)?.patterns.find(p => Number(p.number) === Number(form.number));
    const pattern = existing || newPattern(selectedChapter,form.number,selectedName,form.questionCount);
    if (!apply(item => {
      if (existing) item.patterns.find(p => p.id === existing.id).archived = false;
      else item.patterns.push(pattern);
    })) return;
    setForm({...emptyPattern,chapter:selectedChapter});
    requestAnimationFrame(() => document.getElementById('pattern-'+pattern.id)?.scrollIntoView({block:'center'}));
  };
  const restorePattern = pattern => {
    if (registeredPatternNumbers(storage.getLectures(),readFinance(),subject).has(Number(pattern.number))) {
      setNotice('이미 다른 복습에 등록된 패턴이에요.');
      return;
    }
    apply(item => {item.patterns.find(p => p.id === pattern.id).archived = false;});
  };
  const linkedCount = resetId === reviewId ? storage.financeCycleEntries(lecture.id,reviewId,round.timer.cycle).length : 0;
  const archived = record.patterns.filter(p => p.archived);
  const submit = async () => {
    if (done || !canSubmit) return;
    const finishedAt = Date.now();
    let completed = false;
    const saved = apply((item, current) => {
      const patterns = item.patterns.filter(p => !p.archived);
      if (current.completedAt || !patterns.length || patterns.some(p => !patternMarked(current,p))) return;
      current.timer = setTimerAction(current.timer, 'finish', current.day, readFocus(), finishedAt);
      current.completedAt = new Date(finishedAt).toISOString();
      completed = true;
    });
    if (saved && completed) {
      try { await onComplete(lecture.id,reviewId,finishedAt); }
      catch { setNotice('복습 기록은 저장했지만 타이머 종료 또는 완료음 처리에 문제가 있었어요.'); }
    }
  };
  const setProgress = (pattern, key, value, allowed) => {
    if (!allowed || pattern.held) return;
    apply(item => {
      const saved = item.patterns.find(p => p.id === pattern.id && !p.archived);
      if (!saved) return;
      Object.assign(saved, {[key]:value, ...(key === 'objective' && value !== '완료' ? {corrections:false} : {}),
        ...(value !== '미진입' ? {[key + 'Passed']:true} : {})});
      const active = item.patterns.filter(p => !p.archived);
      item.progress[key] = active.every(p => p[key] === '완료') ? '완료'
        : active.some(p => p[key] !== '미진입') ? '진행 중' : '미진입';
    });
  };
  const setFinancialObjective = (pattern, checked) => apply((item,current) => {
    const saved = item.patterns.find(p => p.id === pattern.id && !p.archived);
    if (!saved || saved.held) return;
    setObjectiveCheck(current,saved,checked);
  });
  const timerAction = async (action,removeLogs=false) => {
    try {
      setResetId(null);
      if (action === 'start') {
        setNotice(await onStart(lecture,review) || '');
        return;
      }
      const now = Date.now();
      changeFinanceTimer(lecture, review, action, now);
      if (action === 'reset') onReset(lecture.id,reviewId,now,removeLogs ? round.timer.cycle : null);
      else onStop(lecture.id,reviewId,now);
      setResetId(null);
      setNotice('');
    } catch { setNotice('타이머 상태를 저장하지 못했습니다.'); }
  };
  const openSolveGuide = () => {
    setGuide(previous => ({section:'solve', version:(previous?.version ?? 0) + 1}));
    requestAnimationFrame(() => {
      guideHeading.current?.focus({preventScroll:true});
      guideHeading.current?.scrollIntoView({block:'start'});
    });
  };
  return (
    <div className="finance-workspace">
    <section className="glass-panel finance-review" aria-label={subject + ' 전용 복습'}>
      <nav className="finance-return" aria-label="복습 화면 나가기">
        <button className="finance-back" type="button" onClick={onHome}>나의 공부방</button>
        <button className="finance-back" type="button" onClick={onClose}><ArrowLeft size={17} aria-hidden="true" />에빙하우스 복습 돌아가기</button>
      </nav>
      <header className="finance-heading">
        <div><p>{subject} · 1471430</p><h2>{lecture.title}</h2></div>
        <button className={btn + ' finance-guide-button'} type="button" aria-expanded={Boolean(guide)}
          onClick={() => setGuide(guide ? null : {section:'days', version:0})}><BookOpen size={17} aria-hidden="true" />학습 가이드</button>
      </header>
      {guide && <FinanceGuide key={guide.version} subject={subject} initialSection={guide.section} headingRef={guideHeading} />}
      <nav className="finance-days" aria-label={subject + ' 복습일'}>
        {lecture.reviews.filter(item => FINANCE_DAYS.includes(item.dayOffset)).map(item =>
          <button key={item.id} type="button" className={btn} aria-current={item.id === reviewId ? 'step' : undefined}
            onClick={() => {setResetId(null);setReviewId(item.id);onSelectRound(lecture.id,item.id);setNotice('');}}>Day {item.dayOffset}
            {record.rounds[item.id]?.completedAt ? ' ✓' : ''}</button>
        )}
      </nav>
      <p className="finance-note"><strong>Day {round.day} · {review.targetDate}</strong> {financial && round.day === 4 ? '패턴기출을 다시 풀고, 혼자 풀 수 있는 패턴의 객관식 짝수 문제를 풀어요.' : financial && round.day === 7 ? '지난 패턴기출 ○는 패턴을 떠올리고 △·×·—는 다시 풀어요. 객관식 홀수 문제를 풀어요.' : lessons[round.day]}</p>
      <div className="finance-overview">
        <section className="finance-tile" aria-label={subject + ' 복습 타이머'}>
          <div className="finance-clock"><div><h3>{subject} 복습 타이머{!financial && ` · 목표 ${targetMs / 60000}분`}</h3><output aria-label={subject + (financial ? ' 실제 집중 시간' : overtimeMs > 0 ? ' 초과 시간' : ' 남은 시간')} data-started-at={linked ? round.timer.since : undefined}>{financial ? fmt(actualMs,true) : overtimeMs > 0 ? '+' + fmt(overtimeMs,true) : fmt(remainingMs)}</output></div>
            <div><div>{done ? '복습 기록 완료' : linked ? (financial ? '집중 시간 기록 중' : remainingMs > 0 ? '집중 시간 차감 중' : '목표 도달 · 초과 복습 중') : financial && round.timer.status === 'expired' ? '집중 종료 · 이어하기 가능' : labels[round.timer.status]}</div>
              <small>뽀모도로 {linked ? '집중 중' : '집중 중 아님'} · 실제 집중 {fmt(actualMs,true)}</small>
              {linked && <output className="finance-focus-time" aria-label="뽀모도로 남은 시간" data-started-at={focus.financeSession.startedAt}>{fmt(focusLeft)}</output>}</div></div>
          <div className="finance-actions">
            <button className="btn btn-primary" type="button" disabled={done || round.timer.status === 'armed'} onClick={() => timerAction('start')}>{financial ? round.timer.status === 'idle' ? '집중 시작' : '복습 이어하기' : remainingMs === 0 ? '초과 복습 이어하기' : ['manual','finished'].includes(round.timer.status) ? '남은 시간 이어하기' : '집중 시작'}</button>
            <button className={btn} type="button" disabled={done || round.timer.status !== 'armed'} onClick={() => timerAction('pause')}>잠시 멈추기</button>
            <button className={btn} type="button" disabled={done || round.timer.status !== 'armed'} onClick={() => timerAction('finish')}>이번 집중 끝내기</button>
            <button className={btn} type="button" disabled={done} onClick={() => setResetId(reviewId)}>타이머 초기화</button>
          </div>
          {activeReview && !linked && <p className="finance-note">
            {activeLecture.title} · Day {activeReview.dayOffset} 집중 중
            {' '}<button type="button" className={btn} onClick={() => onOpenRound(activeLecture.id,activeReview.id,activeReview.targetDate)}>진행 중인 복습 열기</button>
          </p>}
          {notice && <p role="alert" className="finance-notice">{notice}</p>}
          {resetId === reviewId && !done && <div className="finance-reset">
            <strong>Day {round.day} 타이머를 처음으로 돌릴까요?</strong>
            <p>실제 집중은 0이 되고 지금 진행 중인 시간은 저장하지 않아요. 풀이 결과와 교재 진도는 그대로예요.</p>
            <div className="finance-actions">
              <button className={btn} onClick={() => timerAction('reset')}>타이머만 초기화</button>
              {linkedCount > 0 &&
                <button className={btn} onClick={() => timerAction('reset',true)}>뽀모도로 {linkedCount}건도 함께 삭제</button>}
              <button className={btn} onClick={() => setResetId(null)}>취소</button>
            </div>
            <small>함께 삭제할 수 있는 건 지난 초기화 이후 이 회차에 연결된 기록뿐이에요. 예전 버전의 기록은 공부방에서 직접 삭제해 주세요.</small>
          </div>}
        </section>
        <section className="finance-tile" aria-label="객관식 복습 안내">
          <h3>객관식 복습</h3>
          <p><strong>{round.day === 1 ? financial ? '오늘은 패턴기출만 (객관식 미진입)' : '오늘은 패턴기출만' : round.day === 4 ? financial ? '짝수 풀기' : '해당 패턴 객관식 전체' : round.day === 7 ? financial ? '홀수 풀기' : '△ · × 문제만 다시 풀기' : round.day === 14 ? '× 문제만 다시 풀기' : '남은 × 문제 확인'}</strong></p>
          {round.day >= 4 && <><p>객관식 교재에 표시해요. ○ 혼자 맞힘 · △ 헷갈림/힌트로 해결 · × 틀림/모름</p><small>{financial ? round.day === 4 ? '짝수 완료' : round.day === 7 ? '홀수 완료' : '객관식 전체 완료' : '첫 풀이·마킹 완료'} {objectiveCount}/{activePatterns.length} 패턴</small></>}
        </section>
      </div>

      <section className="finance-tile">
        <h3>1. 패턴기출을 복습하고 풀이 결과 고르기</h3>
        <p className="finance-guide-note">패턴은 문제를 푸는 순서예요. 교재에서 해당 패턴에 딸린 기출을 모두 등록해 복습해요.</p>
        <ul className="finance-mark-key" aria-label="기호 뜻">
          <li><strong>○</strong> 처음부터 혼자 풀었어요</li>
          <li><strong>△</strong> 막혔다가 오늘 혼자 풀었어요</li>
          <li><strong>×</strong> 풀어 봤지만 끝내 못 풀었어요</li>
          <li><strong>—</strong> 오늘은 안 풀었어요</li>
        </ul>
        <form className="finance-fields finance-form" onSubmit={add}>
          <label>단원<select aria-label="단원" value={selectedChapter} disabled={!Object.keys(availableCatalog).length} onChange={e => setForm({...emptyPattern,chapter:e.target.value})}>
            <option value="">{Object.keys(availableCatalog).length ? '단원 선택' : '모든 패턴 등록 완료'}</option>
            {Object.keys(catalog).map((chapter,i) => availableCatalog[chapter] && <option key={chapter} value={chapter}>{String(i+1).padStart(2,'0')} · {chapter}</option>)}
          </select></label>
          <label>패턴 번호<select aria-label="패턴 번호" disabled={!selectedChapter} value={selectedName ? form.number : ''} onChange={e => setForm({...form,number:e.target.value})}>
            <option value="">번호 선택</option>
            {Object.keys(availableCatalog[selectedChapter] || {}).sort().map(n => <option key={n} value={n}>패턴 {n}</option>)}
          </select></label>
          <label>패턴 이름<output aria-live="polite">{selectedName || '번호를 고르면 표시돼요'}</output></label>
          <label>패턴기출 수<select aria-label="패턴기출 수" value={form.questionCount} onChange={e => setForm({...form,questionCount:Number(e.target.value)})}>
            <option value={2}>2문제</option><option value={3}>3문제</option>
          </select></label>
          <button type="submit" className="btn btn-primary" disabled={!selectedName}>패턴 추가</button>
        </form>
        {!activePatterns.length && <p>복습에 사용할 패턴을 등록해 주세요.</p>}
        {activePatterns.map(pattern => {
          const allowed = eligibility(record, round, pattern,subject);
          const objective = financial ? objectiveChecklist(record,round,pattern) : null;
          const objectiveComplete = financial ? objective.even && objective.odd : pattern.objective === '완료';
          const parityChecked = round.day === 4 ? objective?.even : objective?.odd;
          const currentMarks = marksForPattern(round,pattern);
          const changeCount = count => apply(item => {
            const saved = item.patterns.find(p => p.id === pattern.id && !p.archived);
            if (saved) setPatternQuestionCount(item,saved,count);
          });
          return <article id={'pattern-'+pattern.id} className="finance-pattern" key={pattern.id} aria-label={pattern.name}>
            <div className="finance-heading">
              <h4><span>{pattern.chapter}</span><b>패턴 {pattern.number}</b>{pattern.name}</h4>
              <div className="finance-actions">
                {patternQuestionCount(pattern) === 2 ? <button type="button" className={btn} onClick={() => changeCount(3)} aria-label={pattern.name+' 패턴기출 3 추가'}>+ 패턴기출 3</button>
                  : canRemoveThirdQuestion(record,pattern) && <button type="button" className={btn} onClick={() => changeCount(2)} aria-label={pattern.name+' 패턴기출 3 제거'}>3번 제거</button>}
                <button type="button" className={btn} aria-label={pattern.name + ' 목록에서 빼기'} onClick={() => patchPattern(pattern.id, {archived:true})}>목록에서 빼기</button>
              </div>
            </div>
            <div className="finance-mark-cards">
              {currentMarks.map((_,index) => <div key={index}>
                <strong>패턴기출 {index + 1}</strong>
                {!done ? <div className="finance-mark-buttons" role="group" aria-label={`${pattern.name} 패턴기출 ${index+1} 마킹`}>
                  {MARKS.map(value => <button type="button" className={btn} key={value} aria-pressed={currentMarks[index] === value}
                    onClick={() => mark(pattern.id,index,currentMarks[index] === value ? null : value)}>{value}</button>)}
                </div> : <p>{currentMarks[index] || '미기록'}</p>}
                <details><summary>회차별 풀이 이력</summary>
                  {FINANCE_DAYS.map(day => <span key={day}>Day {day} {Object.values(record.rounds)
                    .find(row => row.day === day && row.completedAt)?.marks[pattern.id]?.[index] ||
                    (!done && day === round.day && currentMarks[index] ? currentMarks[index] + ' · 작성 중' : '미기록')} </span>)}
                </details>
              </div>)}
            </div>
            <div className="finance-table" tabIndex="0" aria-label={pattern.name + ' 패턴기출 풀이 기록'}>
              <table><thead><tr><th scope="col">문제</th><th scope="col">이번 풀이 결과 (Day {round.day})</th>{FINANCE_DAYS.map(day => <th scope="col" key={day}>Day {day}</th>)}</tr></thead>
                <tbody>{currentMarks.map((_,index) => <tr key={index}><th scope="row">패턴기출 {index + 1}</th>
                  <td>{done || pattern.archived ? currentMarks[index] || '미기록' :
                    <select aria-label={pattern.name + ' 패턴기출 ' + (index + 1) + ' 이번 풀이 결과'} value={currentMarks[index] || ''} onChange={e => mark(pattern.id,index,e.target.value)}>
                      <option value="">미선택</option>{MARKS.map(value => <option key={value}>{value}</option>)}
                    </select>}</td>
                  {FINANCE_DAYS.map(day => {
                    const saved = Object.values(record.rounds).filter(r => r.day === day && r.completedAt && r.marks[pattern.id]?.[index]);
                    const draft = !done && day === round.day && currentMarks[index];
                    if (draft) return <td key={day}><small>{draft} · 작성 중</small></td>;
                    return <td key={day}>{saved.length ? saved.map((r,i) => <span key={i} className="finance-mark" title={r.completedAt}>{r.marks[pattern.id][index]}</span>) : <small>미기록</small>}</td>;
                  })}
                </tr>)}</tbody></table>
            </div>
            {!pattern.archived && round.day >= 4 && <h5 className="finance-step-heading">2. 이 패턴의 교재 복습</h5>}
            {!pattern.archived && round.day >= 4 && (pattern.held ? (
              <dl className="finance-saved-progress" aria-label="멈추기 전에 저장한 교재 진도">
                <div><dt>객관식 · 잠시 멈춤</dt><dd>멈추기 전 진도 · {financial ? objectiveComplete ? '전체 완료' : [objective.even && '짝수 완료',objective.odd && '홀수 완료'].filter(Boolean).join(' · ') || '완료 미기록' : savedProgress[pattern.objective]}</dd></div>
                <div><dt>2차 연습서 · 잠시 멈춤</dt><dd>멈추기 전 진도 · {savedProgress[pattern.advanced]}</dd></div>
              </dl>
            ) : <div className="finance-fields finance-progress">
              {financial ? <div className="finance-check-help">
                {round.day === 4 || round.day === 7 ? <label className="finance-check"><input type="checkbox" checked={parityChecked}
                  onChange={e => setFinancialObjective(pattern,e.target.checked)} />{round.day === 4 ? '짝수 완료' : '홀수 완료'}</label> :
                  <small>객관식 · 짝수 {objective.even ? '완료' : '미완료'} · 홀수 {objective.odd ? '완료' : '미완료'}</small>}
                {!allowed.objective && <small>패턴기출을 혼자 풀 수 있게 되면 객관식을 시작해요.</small>}
              </div> : <div className="finance-check-help">
                <label className="finance-check"><input type="checkbox" checked={pattern.objective === '완료'} disabled={!allowed.objective}
                  onChange={e => setProgress(pattern,'objective',e.target.checked ? '완료' : '진행 중',allowed.objective)} />객관식 첫 풀이·마킹 완료</label>
                <small>{!allowed.objective ? '패턴기출을 혼자 풀 수 있게 되면 객관식을 시작해요.' : '해당 패턴의 문제를 모두 한 번 풀고 교재에 ○·△·×를 표시했다면 체크해요. 틀린 문제가 있어도 체크할 수 있어요.'}</small>
                {round.day >= 7 && <small><strong>{round.day === 7 ? '오늘 객관식: △·×만 다시 풀어요.' : '오늘 객관식: ×만 다시 풀어요.'}</strong>{pattern.objective !== '완료' && ' 첫 풀이가 남았다면 먼저 마무리해요.'}</small>}
              </div>}
              {round.day >= 14 && <>
                <div className="finance-check-help">
                  <label className="finance-check"><input type="checkbox" checked={pattern.corrections}
                    disabled={!allowed.objective || !objectiveComplete} onChange={e => patchPattern(pattern.id,{corrections:e.target.checked})} />객관식 × 문제를 모두 혼자 풀 수 있어요</label>
                  <small>× 문제가 없거나, 다시 풀어 모두 해결했다면 체크해요. 2차 연습서 시작 조건이에요.</small>
                </div>
                <label>2차 연습서 · {allowed.advanced ? '공부할 수 있음' : '아직 시작할 단계가 아님'}
                  <select aria-label={pattern.name+' 2차 연습서 진도'} value={pattern.advanced} disabled={!allowed.advanced}
                    onChange={e => setProgress(pattern,'advanced',e.target.value,allowed.advanced)}>
                    {PROGRESS.map(value => <option key={value}>{value}</option>)}
                  </select>
                </label>
              </>}
            </div>)}
            {!pattern.archived && round.day >= 4 && <div className="finance-hold" data-held={pattern.held}>
              <div>
                <strong>{pattern.held ? '이제 패턴(풀이 순서)이 기억나나요?' : '패턴(풀이 순서)이 기억나나요?'}</strong>
                <p id={'finance-hold-' + pattern.id}>
                  {pattern.held
                    ? '패턴기출로 돌아가 해설을 덮고 다시 풀어보세요. 패턴이 떠오르면 멈췄던 객관식이나 2차 연습서를 이어 하세요. 위의 △나 ○는 그대로 남아요.'
                    : '객관식이나 2차 연습서에서 패턴이 기억나지 않으면 교재 공부를 잠시 멈추고 패턴기출로 돌아가세요. 계산을 틀리거나 조건을 놓친 단순 실수라면 그 문제만 다시 풀고 계속하세요.'}
                </p>
                <button className={btn + ' finance-guide-jump'} type="button" onClick={openSolveGuide}>패턴기출에서 막혔을 때 가이드 보기</button>
              </div>
              <button className={pattern.held ? 'btn btn-primary' : btn} type="button"
                aria-describedby={'finance-hold-' + pattern.id} onClick={() => patchPattern(pattern.id,{held:!pattern.held})}>
                {pattern.held ? '교재 공부 이어 하기' : '교재 공부 잠시 멈추기'}
              </button>
            </div>}
          </article>;
        })}
        {!!archived.length && <details>
          <summary>목록에서 뺀 패턴 {archived.length}개</summary>
          {archived.map(p => <div className="finance-heading" key={p.id}>
            <span>{p.chapter} · 패턴 {p.number} · {p.name}</span>
            <button className={btn} disabled={registeredNumbers.has(Number(p.number))} onClick={() => restorePattern(p)}>{registeredNumbers.has(Number(p.number)) ? '다른 복습에 등록됨' : '기록과 함께 복원'}</button>
          </div>)}
        </details>}
      </section>
      <footer className="finance-tile finance-heading">
        <div className="finance-check-help">
          <label className="finance-check"><input type="checkbox" checked={round.binder} disabled={round.day === 1 || done}
            aria-describedby="finance-binder-help"
            onChange={e => apply((item,current) => {if (!current.completedAt) current.binder=e.target.checked;})} />오늘 바인더에 메모했어요</label>
          <small id="finance-binder-help">{round.day === 1 ? 'Day 1에는 바인더를 쓰지 않아요.' : '오늘 바인더에 패턴(풀이 순서), 주의할 조건, 반복한 실수 중 하나라도 적거나 고쳤다면 체크하세요. 적을 게 없으면 건너뛰어도 돼요.'}</small>
        </div>
        <div><button type="button" className="btn btn-primary" disabled={done || !canSubmit} onClick={submit}>
          {done ? '복습 기록 완료' : '풀이 결과 저장하고 복습 끝내기'}</button>
          {!done && !canSubmit && <p className="finance-note">모든 문항을 선택해 주세요. 시도하지 않은 문항은 —로 기록합니다.</p>}</div>
      </footer>
    </section>
    </div>
  );
}

import { useRef, useState } from 'react';
import { ArrowRight, Clipboard, Settings } from 'lucide-react';
import { REASON_GUIDES, RULES, durationText } from '../utils/recovery.mjs';
import RecoveryDiagram from './RecoveryDiagrams.jsx';
import RecoverySettings from './RecoverySettings.jsx';
import RecoveryStudyChart from './RecoveryStudyChart.jsx';
import { GUIDE_LIBRARY, RULE_LABELS, conditionFact } from './recoveryGuides.js';

const CONDITION_LABELS = { matched: '기준 벗어남', clear: '기준 내', unknown: '미확인', disabled: '안내 꺼짐' };

function CoachDraft({ guide }) {
  const [question, setQuestion] = useState(`Human-OS 회복지원 상담입니다.
발생한 상황: ${guide.title}
현재 직접 확인한 사실: [필요할 때만 입력]

지금 할 행동 하나와, 쉬거나 다시 확인할 조건을 알려주세요. 확인되지 않은 원인은 단정하지 말아 주세요.`);
  const [status, setStatus] = useState('');
  const field = useRef(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(question);
      setStatus('질문 초안을 복사했어요.');
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus('초안을 선택했어요. 기기의 복사 기능을 사용해 주세요.');
    }
  };
  return (
    <details className="recovery-details">
      <summary>멘탈코치에게 질문</summary>
      <div className="recovery-form">
        <p>초안을 확인하고 복사해 사용 중인 ChatGPT 멘탈코치에 붙여 넣으세요.</p>
        <label>질문 초안<textarea ref={field} value={question} onChange={event => setQuestion(event.target.value)} rows={6} /></label>
        <button type="button" className="btn btn-secondary" onClick={copy} disabled={!question.trim()}><Clipboard size={16} aria-hidden="true" /> 질문 초안 복사</button>
        <div role="status">{status}</div>
      </div>
    </details>
  );
}

function TodayConditions({ recovery, selectGuide, children }) {
  const { evaluation, settings } = recovery;
  return (
    <section className="glass-panel recovery-panel" aria-labelledby="recovery-automatic-title">
      <div className="recovery-panel-heading">
        <h2 id="recovery-automatic-title">자동 감지</h2>
        {!settings.enabled && <small>자동 안내 꺼짐</small>}
      </div>
      <dl className="recovery-observations">
        {RULES.map(rule => {
          const item = evaluation[rule];
          const status = item.state === 'unknown' && !item.configured ? '기준 미설정' : CONDITION_LABELS[item.state];
          const fact = conditionFact(rule, item);
          const threshold = rule !== 'meal' && item.configured && item.state !== 'disabled'
            ? rule === 'wake' ? `기준 ${item.threshold}` : `기준 ${durationText(item.threshold)}` : '';
          const displayStatus = rule === 'meal' && item.state === 'clear' ? '등록 식단' : status;
          return <div key={rule}>
            <dt>{RULE_LABELS[rule]}</dt>
            <dd>
              <strong data-state={item.state}>{displayStatus}</strong>
              {(fact || threshold) && <small>{[fact, threshold].filter(Boolean).join(' · ')}</small>}
              {item.state === 'matched' && <button type="button" className="recovery-text-button"
                aria-label={`${RULE_LABELS[rule]} 대응법 보기`} onClick={() => selectGuide(rule, [rule])}>대응법 보기</button>}
            </dd>
          </div>;
        })}
      </dl>
      {children}
    </section>
  );
}

function GuideAction({ guide, recovery, fromNotice, onOpenSupplementary }) {
  const action = recovery.settings.edits[guide.id] || guide.action;
  const facts = fromNotice.filter(rule => recovery.evaluation[rule].state === 'matched')
    .map(rule => conditionFact(rule, recovery.evaluation[rule]));
  return (
    <>
      <div className="recovery-selected" aria-live="polite">
        {facts.length > 0 && <p className="recovery-observed"><strong>확인한 기록</strong> {facts.join(' · ')}</p>}
        <h3>{guide.title}</h3>
        {guide.principle && <p>{guide.principle}</p>}
        <div className="recovery-next">
          <ArrowRight size={18} aria-hidden="true" />
          <div><strong>지금 할 일</strong><p>{action}</p></div>
        </div>
        {guide.recheck && <small>{guide.recheck}</small>}
        {guide.id === 'hard' && <div><button type="button" className="btn btn-secondary" onClick={onOpenSupplementary}>보충 슬롯 열기</button></div>}
      </div>
      <CoachDraft key={guide.id} guide={guide} />
    </>
  );
}

function Library() {
  return (
    <section className="glass-panel recovery-panel recovery-principles">
        <h2>변수가 생겼을 때 기억할 세 가지</h2>
        <ul>
          <li>영향을 받은 일정만 조정해요.</li>
          <li>이미 마친 공부는 그대로 두고, 하루 전체에 대한 평가는 잠시 미뤄요.</li>
          <li>가벼운 공부와 휴식 중 지금 가능한 쪽을 골라요.</li>
        </ul>
      <div className="recovery-library-concepts">
        <RecoveryDiagram type="carryover" />
        <RecoveryDiagram type="schedule" />
      </div>
    </section>
  );
}

export default function RecoverySystem({ recovery, entry, onOpenSupplementary }) {
  const [view, setView] = useState(entry?.view || 'guide');
  const [selected, setSelected] = useState(entry?.guide);
  const [fromNotice, setFromNotice] = useState(entry?.rules || []);
  const [message, setMessage] = useState('');
  const [reasonEditor, setReasonEditor] = useState(null);
  const guides = [...GUIDE_LIBRARY, ...recovery.settings.custom].filter(guide => !recovery.settings.hiddenGuides.includes(guide.id));
  const guide = guides.find(item => item.id === selected);
  const manualGuides = guides.filter(item => !RULES.includes(item.id));
  const savedReason = id => recovery.timeline.at(-1)?.manualEntries?.find(item => item.guide === id)?.reason || '';
  const automaticGuide = guide && RULES.includes(guide.id) ? guide : null;
  const manualGuide = guide && !automaticGuide ? guide : null;
  const selectGuide = (id, rules = []) => {
    setSelected(id);
    setFromNotice(rules);
    setReasonEditor(null);
    if (rules.length) recovery.recordOpened(rules);
  };
  const beginManual = async (id, reason, submittedEditor) => {
    try {
      await recovery.beginManual(id, reason);
      if (submittedEditor) setReasonEditor(current => current === submittedEditor ? null : current);
      setMessage('');
    }
    catch { setMessage('회복지원을 켜지 못했어요. 다시 시도해 주세요.'); }
  };
  const chooseManual = id => {
    selectGuide(id);
    if (REASON_GUIDES.includes(id)) setReasonEditor({ guide: id, value: savedReason(id) });
    else void beginManual(id);
  };
  const endRecovery = async () => {
    try {
      await recovery.end();
      setSelected(null);
      setFromNotice([]);
      setReasonEditor(null);
      setMessage('');
    } catch { setMessage('종료 상태를 저장하지 못했어요. 다시 시도해 주세요.'); }
  };
  return (
    <div className="hos-recovery">
      <nav className="recovery-tabs" aria-label="회복지원 메뉴">
        <button className="btn btn-secondary" type="button" aria-current={view === 'guide' ? 'page' : undefined}
          onClick={() => setView('guide')}>상황별 대응</button>
        <div className="recovery-tabs-right">
          <button className="btn btn-secondary" type="button" aria-current={view === 'library' ? 'page' : undefined}
            onClick={() => setView('library')}>원칙과 개념도</button>
          <button className="btn btn-secondary" type="button" aria-label="안내 설정" title="안내 설정"
            aria-current={view === 'settings' ? 'page' : undefined} onClick={() => setView('settings')}>
            <Settings size={19} aria-hidden="true" />
          </button>
        </div>
      </nav>
      {recovery.active && <div className="recovery-active-row">
        <strong role="status">회복지원 작동 중</strong>
        <span>{recovery.active.source === 'manual' ? '수동으로 시작' : '기록에서 자동 감지'}</span>
        <button type="button" className="btn btn-secondary" onClick={endRecovery}>회복지원 종료</button>
      </div>}
      {message && <small role="status">{message}</small>}
      {view === 'guide' && <>
        <TodayConditions recovery={recovery} selectGuide={selectGuide}>
          {automaticGuide && <GuideAction guide={automaticGuide} recovery={recovery} fromNotice={fromNotice} />}
        </TodayConditions>
        <section className="glass-panel recovery-panel recovery-situations" aria-labelledby="recovery-manual-title">
          <div><h2 id="recovery-manual-title">수동 입력</h2><p>지금 있었던 일을 고르면 회복지원을 시작할 수 있어요.</p></div>
          <div className="recovery-choices" aria-label="상황 선택">
            {manualGuides.map(item => <button key={item.id} type="button" className="btn btn-secondary"
              aria-pressed={manualGuide?.id === item.id}
              onClick={() => chooseManual(item.id)}>{item.label || item.title}</button>)}
          </div>
          {reasonEditor && <form className="recovery-form recovery-reason" onSubmit={event => {
            event.preventDefault();
            void beginManual(reasonEditor.guide, reasonEditor.value, reasonEditor);
          }}>
            <label>{manualGuides.find(item => item.id === reasonEditor.guide)?.label} 사유 (선택)
              <input maxLength={160} value={reasonEditor.value}
                onChange={event => setReasonEditor({ ...reasonEditor, value: event.target.value })} />
            </label>
            <button type="submit" className="btn btn-primary">{recovery.active?.source === 'manual' &&
              recovery.active.guide === reasonEditor.guide ? '사유 저장' : '회복지원 시작'}</button>
          </form>}
          {manualGuide && <>
            {savedReason(manualGuide.id) && <p className="recovery-reason-text"><strong>저장한 사유</strong> {savedReason(manualGuide.id)}</p>}
            <GuideAction guide={manualGuide} recovery={recovery} fromNotice={[]} onOpenSupplementary={onOpenSupplementary} />
          </>}
        </section>
        <RecoveryStudyChart timeline={recovery.timeline} guides={guides} expectedPercent={recovery.settings.expectedPercent}
          expectedByGuide={recovery.settings.expectedByGuide} dailyDeclinePercent={recovery.settings.dailyDeclinePercent} />
      </>}
      {view === 'library' && <Library />}
      {view === 'settings' && <RecoverySettings settings={recovery.settings} changeSettings={recovery.changeSettings} />}
    </div>
  );
}

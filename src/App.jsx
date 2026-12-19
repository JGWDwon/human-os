import { FINANCE_EVENT, PATTERN_SUBJECTS, financeResumeTarget } from './utils/financeReview.mjs';
import { Sun, Moon } from 'lucide-react';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Settings, BarChart2, Zap, Trophy, Download, Upload, X, BookOpen, Target, RotateCw, Bookmark, Shield, Compass } from 'lucide-react';
import confetti from 'canvas-confetti';
import { demoTarget } from './utils/financeDemo';
import PomodoroTracker from './components/PomodoroTracker';
import ForestPixelMap from './components/ForestPixelMap';
import InsightsDashboard from './components/InsightsDashboard';
import FinanceReview from './components/FinanceReview';
import EbbinghausPlanner from './components/EbbinghausPlanner';
import DDayModal from './components/DDayModal';
import SubjectModal from './components/SubjectModal';
import SupplementaryModal from './components/SupplementaryModal';
import RecoverySystem from './components/RecoverySystem';
import RecoveryNotice from './components/RecoveryNotice';
import SleepReminder from './components/SleepReminder';
import { ActionPrinciple, ThoughtGuide } from './components/ThoughtGuide';
import useThoughtReminders from './utils/useThoughtReminders';
import useRecovery from './utils/useRecovery';
import { storage } from './utils/storage';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const RelayPanel = lazy(() => import('./components/RelayPanel.jsx'));
const relayEnabled = import.meta.env.VITE_HUMANOS_RELAY_ENABLED === '1';
const reviewResumeKeys = {'재무':'human_os_last_finance_review', '원가':'human_os_last_cost_review'};

function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('humanos_ui_theme_v12') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  useEffect(() => { document.documentElement.dataset.hosTheme = theme; try { localStorage.setItem('humanos_ui_theme_v12', theme); } catch {} }, [theme]);
  const [activeView, setActiveView] = useState(() => demoTarget() ? 'finance-review' : 'main'); // 'main' | 'ebbinghaus' | 'insights' | 'settings'
  const [thoughtGuideOpen, setThoughtGuideOpen] = useState(false);
  const thoughtReminders = useThoughtReminders(setThoughtGuideOpen);
  const [recoveryEntry, setRecoveryEntry] = useState(null);
  const recovery = useRecovery(activeView === 'recovery');
  const openRecovery = (target, rules) => {
    setRecoveryEntry(previous => ({ revision: (previous?.revision || 0) + 1,
      ...(target === 'settings' ? { view: 'settings' } : { guide: target, rules }) }));
    if (rules?.length) recovery.recordOpened(rules);
    setActiveView('recovery');
    window.scrollTo(0, 0);
  };
  const recoveryNotice = recovery.noticeRules.length > 0
    ? <RecoveryNotice recovery={recovery} onOpen={openRecovery} /> : null;
  const [financeTarget,setFinanceTarget] = useState(demoTarget);
  const financeControls = useRef(null);
  const [reviewEntry,setReviewEntry] = useState(null);
  const [lastFinanceReview, setLastFinanceReview] = useState(() => Object.fromEntries(
    PATTERN_SUBJECTS.map(subject => {
      try { return [subject, JSON.parse(localStorage.getItem(reviewResumeKeys[subject]) || 'null')]; }
      catch { return [subject, null]; }
    })));
  const [, setFinanceRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setFinanceRevision(value => value + 1);
    window.addEventListener(FINANCE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(FINANCE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const patternLectures = activeView === 'main' ? storage.getLectures() : [];
  const resumeFinance = Object.fromEntries(PATTERN_SUBJECTS.map(subject => [
    subject, financeResumeTarget(patternLectures, lastFinanceReview[subject], Date.now(), subject)
  ]));
  const rememberFinance = (lectureId, reviewId) => {
    const subject = storage.getLectures().find(item => item.id === lectureId)?.subject;
    if (!reviewResumeKeys[subject]) return;
    const target = {lectureId, reviewId};
    setLastFinanceReview(previous => ({...previous,[subject]:target}));
    localStorage.setItem(reviewResumeKeys[subject], JSON.stringify(target));
  };
  const showWeeklyFinance = subject => {
    setReviewEntry({subject});
    setActiveView('ebbinghaus');
  };
  const chooseFinanceFromHome = subject => {
    const target = resumeFinance[subject];
    if (!target) return showWeeklyFinance(subject);
    openFinanceReview(target.lectureId, target.reviewId, {subject, weekStart:reviewWeekStart(target.date)});
  };
  const reviewWeekStart = date => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() - d.getDay());
    return d.getTime();
  };
  const showReviewPlanner = () => {
    setReviewEntry(null);
    setActiveView('ebbinghaus');
    window.scrollTo(0,0);
  };
  const returnToWeeklyReview = () => {
    setReviewEntry(previous => previous || {subject:financeLecture?.subject || '재무'});
    setActiveView('ebbinghaus');
  };
  const openFinanceReview = (lectureId,reviewId,entry) => {
    setReviewEntry(entry);
    rememberFinance(lectureId,reviewId);
    setFinanceTarget({lectureId,reviewId});
    setActiveView('finance-review');
    window.scrollTo(0,0);
  };
  const financeLecture = activeView === 'finance-review'
    ? storage.getLectures().find(item => item.id === financeTarget?.lectureId)
    : null;

  const [goalHost, setGoalHost] = useState(null);
  const [dailyHost, setDailyHost] = useState(null);
  const [settingsVisited, setSettingsVisited] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
  });
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [showDDayModal, setShowDDayModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showSupplementaryModal, setShowSupplementaryModal] = useState(false);
  const [pendingSlotsCount, setPendingSlotsCount] = useState(() => {
    return storage.getSupplementarySlots().filter(s => !s.isCompleted).length;
  });
  const [dDays, setDDays] = useState(() => storage.getDDays());
  const fileInputRef = useRef(null);

  useEffect(() => {
    // In-App Update Detector for native app experience
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(reg => {
        // If a new worker is already waiting, trigger update alert immediately
        if (reg.waiting) {
          setUpdateAvailable(true);
        }
        // Proactively ask server if a newer service worker exists
        reg.update().catch(() => {});

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateAvailable(true);
              }
            });
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        setUpdateAvailable(true);
      });
    }

    const handleDDaysUpdated = () => {
      setDDays(storage.getDDays());
    };
    window.addEventListener('ddays-updated', handleDDaysUpdated);

    const handleSlotsUpdated = () => {
      setPendingSlotsCount(storage.getSupplementarySlots().filter(s => !s.isCompleted).length);
    };
    const handleOpenSlotsModal = () => {
      setShowSupplementaryModal(true);
    };
    window.addEventListener('supplementary-slots-updated', handleSlotsUpdated);
    window.addEventListener('open-supplementary-modal', handleOpenSlotsModal);

    return () => {
      window.removeEventListener('ddays-updated', handleDDaysUpdated);
      window.removeEventListener('supplementary-slots-updated', handleSlotsUpdated);
      window.removeEventListener('open-supplementary-modal', handleOpenSlotsModal);
    };
  }, []);

  const calcDDay = (targetDateStr) => {
    if (!targetDateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDateStr + 'T00:00:00');
    const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'D-Day';
    if (diffDays > 0) return `D-${diffDays}`;
    return `D+${Math.abs(diffDays)}`;
  };

  const handleApplyUpdate = async () => {
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          await reg.update();
        }
        // Workbox retires old assets after the replacement cache is ready.
      } catch (e) {
        console.error('Update apply error:', e);
      }
    }
    // Hard reload with cache-buster query to guarantee freshest HTML/JS on mobile PWAs
    window.location.href = window.location.pathname + '?t=' + Date.now();
  };

  const handleDateSelect = (date) => {
    setSelectedDate(date);
  };

  const triggerRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  // Backup & Restore Handlers (Moved into Settings for clean UI)
  const handleExport = async () => {
    const data = storage.getAllData();
    const jsonStr = JSON.stringify(data, null, 2);
    const now = new Date();
    const localDateStr = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
    const filename = `human-os-backup-${localDateStr}.json`;

    if (Capacitor.isNativePlatform()) {
      try {
        await Filesystem.writeFile({
          path: filename,
          data: jsonStr,
          directory: Directory.Cache,
          encoding: Encoding.UTF8
        });
        const { uri } = await Filesystem.getUri({
          path: filename,
          directory: Directory.Cache
        });
        await Share.share({
          title: 'Human OS 백업 파일',
          text: '내 Human OS 데이터 백업 파일입니다.',
          url: uri,
          dialogTitle: '백업 파일 저장 위치 선택'
        });
      } catch (e) {
        alert('저장 실패: ' + e.message);
      }
    } else {
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (json.version && Object.hasOwn(json, 'pomodoro') && Object.hasOwn(json, 'lectures')) {
          if (!window.confirm('이 기기의 학습 기록을 백업 파일 내용으로 바꿀까요? 백업에 비어 있는 항목도 그대로 복원해요.')) return;
          if (!storage.importData(json, {replace:true})) { alert("백업 형식이 잘못되었거나 복원에 실패했습니다. 기존 기록은 유지됩니다."); return; }
          alert('데이터 복구가 완료되었습니다! 앱을 재시작합니다.');
          window.location.reload();
        } else {
          alert('유효하지 않은 백업 파일입니다.');
        }
      } catch (err) {
        alert('파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
  };

  const todayFormatted = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

  return (
    <>
      <div className="app-container hos6-shell" data-theme={theme}>
        
        <aside className="hos6-sidebar" aria-label="주 메뉴">
          <button className="hos6-brand" onClick={() => setActiveView('main')}><span className="hos6-brand-mark">H</span><span>human.os<small>나의 학습 공간</small></span></button>
          <div className="hos6-sidebar-caption">개인 학습 공간<br/>학습기록용 · HUMAN-OS</div>
          <nav className="hos6-nav" aria-label="주요 화면">
            <button aria-label="나의 공부방" title="나의 공부방" aria-current={activeView === 'main' ? 'page' : undefined} onClick={() => setActiveView('main')}><Target size={20}/><span>나의 공부방</span></button>
            <button aria-label="에빙하우스 복습" title="에빙하우스 복습" aria-current={['ebbinghaus','finance-review'].includes(activeView) ? 'page' : undefined} onClick={showReviewPlanner}><BookOpen size={20}/><span>에빙하우스 복습</span></button>
            <button aria-label="보충 슬롯" title="보충 슬롯" onClick={() => setShowSupplementaryModal(true)}><Bookmark size={20}/><span>보충 슬롯</span>{pendingSlotsCount > 0 && <strong className="hos6-count">{pendingSlotsCount}</strong>}</button>
            <button aria-label="회복지원" title="회복지원" aria-description={recovery.active ? '회복지원 작동 중' : undefined} aria-current={activeView === 'recovery' ? 'page' : undefined} onClick={() => {
              if (activeView === 'recovery') return;
              const guide = recovery.deferredRules[0] || recovery.active?.guide;
              const rules = recovery.deferredRules.length ? recovery.deferredRules :
                guide && recovery.active?.source === 'automatic' ? [guide] : [];
              openRecovery(guide, rules);
              recovery.clearDeferred();
            }}><Shield size={20}/><span>회복지원</span>{recovery.active && <i className="recovery-pending" aria-hidden="true" />}</button>
            <button aria-label="성장 리포트" title="성장 리포트" aria-current={activeView === 'insights' ? 'page' : undefined} onClick={() => setActiveView('insights')}><BarChart2 size={20}/><span>성장 리포트</span></button>
            <button type="button" className="hos-thought-shortcut" aria-label="생각이 많아질 때" title="생각이 많아질 때" aria-haspopup="dialog" onClick={() => setThoughtGuideOpen(true)}><Compass size={20} aria-hidden="true"/><span>생각이 많아질 때</span></button>
          </nav>
          <div className="hos6-sidebar-foot">
            <div className="hos6-sidebar-tools" role="group" aria-label="화면 도구">
              <button type="button" onClick={() => setTheme(v => v === 'dark' ? 'light' : 'dark')}
                aria-label={theme === 'dark' ? '일반 모드로 전환' : '다크 모드로 전환'}
                title={theme === 'dark' ? '일반 모드로 전환' : '다크 모드로 전환'}>
                {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
              </button>
              <button type="button" onClick={handleApplyUpdate}
                aria-label={updateAvailable ? '업데이트 적용' : '새로고침'}
                title={updateAvailable ? '업데이트 적용' : '새로고침'}>
                <RotateCw size={18} aria-hidden="true" />
                {updateAvailable && <span className="hos6-update-dot" aria-hidden="true" />}
              </button>
              <button type="button" aria-label="환경 설정" title="환경 설정" aria-current={activeView === 'settings' ? 'page' : undefined}
                onClick={() => { setSettingsVisited(true); setActiveView('settings'); window.scrollTo(0, 0); }}>
                <Settings size={19} aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
        <header className="hos6-header" data-home={activeView === 'main' ? 'yes' : 'no'}>
          <div className="hos6-header-top">
            <div>
              <p className="hos6-eyebrow">MY LEARNING SPACE</p>
              <h1>{({main:'나의 공부방',ebbinghaus:'에빙하우스 복습','finance-review':(financeLecture?.subject || '재무') + ' 복습',insights:'성장 리포트',settings:'환경 설정',recovery:'회복지원'})[activeView]}</h1>
              <p className="hos6-date">{todayFormatted}</p>
            </div>
            {activeView === 'main' && <div className="hos-goal-host" ref={setGoalHost} />}
          </div>
          <div className="hos-status-row">

            <button type="button" className="hos-exam-card" onClick={() => setShowDDayModal(true)}><Target size={22}/>{!dDays.length && <span>D-day 설정</span>}{dDays.map((d,idx)=><div key={d.id || idx}><span className="hos-label">{d.label}</span><strong>{calcDDay(d.targetDate) || '-'}</strong></div>)}</button>
          </div>
        </header>
        {activeView === 'main' && <ActionPrinciple onOpen={() => setThoughtGuideOpen(true)} />}
        {recoveryNotice}

        {/* MAIN VIEWS & CONTENT AREA */}
        {/* ========================================================================= */}
        {activeView === 'insights' ? (
          <InsightsDashboard onClose={() => setActiveView('main')} />
        ) : activeView === 'ebbinghaus' ? (
          <EbbinghausPlanner key={reviewEntry ? 'weekly' : 'planner'} onClose={() => setActiveView('main')} onOpenFinance={openFinanceReview} weeklyEntry={reviewEntry} />
        ) : activeView === 'finance-review' ? (
          financeLecture ? <FinanceReview key={financeTarget.lectureId + ':' + financeTarget.reviewId}
            lecture={financeLecture} initialReviewId={financeTarget.reviewId} onClose={returnToWeeklyReview}
            onHome={() => setActiveView('main')} onSelectRound={rememberFinance}
            onOpenRound={(lectureId,reviewId,date) => openFinanceReview(lectureId,reviewId,{subject:storage.getLectures().find(item => item.id === lectureId)?.subject,weekStart:reviewWeekStart(date)})}
            onStart={(lecture,review) => financeControls.current?.start(lecture,review)}
            onReset={(...args) => financeControls.current?.reset(...args)}
            onComplete={(lectureId,reviewId,now) => financeControls.current?.complete(lectureId,reviewId,now)}
            onStop={(lectureId,reviewId,now) => financeControls.current?.stop(lectureId,reviewId,now)} />
          : <EbbinghausPlanner key={reviewEntry ? 'weekly' : 'planner'} onClose={() => setActiveView('main')} onOpenFinance={openFinanceReview} weeklyEntry={reviewEntry} />
        ) : activeView === 'recovery' ? (
          <RecoverySystem key={recoveryEntry?.revision} recovery={recovery} entry={recoveryEntry}
            onOpenSupplementary={() => setShowSupplementaryModal(true)} />
        ) : null}
        {settingsVisited && <div hidden={activeView !== 'settings'}>
          <div className="glass-panel animate-fade-in hos-settings" style={{ marginBottom: '1rem', background: "var(--hos-subtle)", border: '1px solid var(--accent-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings size={20} color="var(--accent-secondary)" /> 환경 설정
              </h3>
              <button onClick={() => setActiveView('main')} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem' }}>닫기</button>
            </div>

            {relayEnabled && <section className="hos-settings-pc" aria-label="PC에서 분석하기">
              <Suspense fallback={<p>PC 연결 준비 중…</p>}><RelayPanel /></Suspense>
            </section>}

            {/* 최신 업데이트 및 캐시 갱신 */}
            <div style={{
              background: "var(--hos-subtle)",
              padding: '1rem',
              borderRadius: '8px',
              marginBottom: '1.25rem',
              border: updateAvailable ? '1.5px solid #ec4899' : "1px solid var(--panel-border)",
              boxShadow: updateAvailable ? "none" : 'none'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ fontWeight: 'bold', color: "var(--text-primary)", fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <RotateCw size={16} color={updateAvailable ? '#ec4899' : '#38bdf8'} />
                  앱 최신 버전 업데이트 및 새로고침
                </div>
                {updateAvailable && (
                  <span style={{ fontSize: "0.875rem", background: '#ec4899', color: '#fff', padding: '0.15rem 0.5rem', borderRadius: '10px', fontWeight: 'bold' }}>
                    새 버전 발견! 🚀
                  </span>
                )}
              </div>
              <button 
                onClick={handleApplyUpdate}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '0.65rem',
                  fontSize: '0.88rem',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  background: 'linear-gradient(90deg, #8b5cf6, #ec4899)',
                  border: 'none',
                  color: "var(--text-primary)",
                  boxShadow: "none",
                  cursor: 'pointer'
                }}
              >
                <RotateCw size={16} /> 🚀 최신 버전으로 즉시 업데이트 및 캐시 새로고침
              </button>
            </div>

            {/* 백업 및 복구 영역 */}
            <div style={{ background: "var(--hos-subtle)", padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
              <div style={{ fontWeight: 'bold', color: "var(--text-primary)", fontSize: '0.9rem', marginBottom: '0.75rem' }}>데이터 백업 및 복구</div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={handleExport}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <Download size={16} /> 데이터 파일 백업
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <Upload size={16} /> 백업 파일 복구
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImport} 
                  accept=".json" 
                  style={{ display: 'none' }} 
                />
              </div>
            </div>

            {/* 시험 목표(D-Day) 및 과목 설정 */}
            <div style={{ background: "var(--hos-subtle)", padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
              <div style={{ fontWeight: 'bold', color: "var(--text-primary)", fontSize: '0.9rem', marginBottom: '0.75rem' }}>시험 목표(D-Day) 및 공부 과목 설정</div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={() => setShowDDayModal(true)}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: "var(--hos-gold)", borderColor: 'rgba(245, 158, 11, 0.4)' }}
                >
                  <Target size={16} /> 1차 / 2차 D-Day 설정
                </button>
                <button 
                  onClick={() => setShowSubjectModal(true)}
                  className="btn btn-secondary"
                  style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: "var(--hos-blue)", borderColor: 'rgba(56, 189, 248, 0.4)' }}
                >
                  <BookOpen size={16} /> 공부 과목 관리
                </button>
              </div>
            </div>

            {/* 데이터 관리 및 초기화 */}
            <div style={{ paddingTop: '1rem', borderTop: "1px solid var(--panel-border)" }}>
              <h4 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>데이터 관리 및 초기화</h4>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={() => {
                    if (window.confirm(`${selectedDate}의 공부시간과 상세 집중 기록을 삭제할까요?`)) {
                      storage.clearStudyDay(selectedDate);
                      window.dispatchEvent(new Event('study-day-cleared'));
                      setRefreshTrigger(prev => prev + 1);
                    }
                  }}
                  className="btn btn-secondary"
                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', flex: 1 }}
                >
                  선택한 날짜 공부 기록 지우기
                </button>
                <button 
                  onClick={() => {
                    if(window.confirm('모든 공부 기록과 다이어리 기록을 완전히 초기화하시겠습니까? (이 작업은 되돌릴 수 없습니다)')) {
                      localStorage.clear();
                      window.location.reload();
                    }
                  }}
                  className="btn"
                  style={{
                    padding: '0.4rem 0.8rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    color: "var(--hos-red)",
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    fontSize: '0.85rem',
                    flex: 1
                  }}
                >
                  모든 데이터 초기화
                </button>
              </div>
            </div>
          </div>
        </div>}

        { /* ========================================================================= */
          /* MAIN VIEW: 1:1 SIDE-BY-SIDE (타이머 & 캘린더 한눈에 보기) */
          /* ========================================================================= */
          <>
            <div hidden={activeView !== 'main'}><div className="hos6-home-grid">
              {/* Left Column: Pomodoro Timer */}
              <div className="hos-focus-column">
                <PomodoroTracker 
                  selectedDate={selectedDate}
                  goalHost={goalHost}
                  financeControls={financeControls}
                  onChooseFinance={chooseFinanceFromHome}
                  financeResume={resumeFinance}
                  onUpdate={triggerRefresh} 
                  onOpenSupplementary={() => setShowSupplementaryModal(true)} 
                />

              </div>
              
              {/* Right Column: Calendar Forest (4h/6h/8h Study Goal Pixel Map) */}
              <div className="hos-context-column">
              <section className="glass-panel hos-home-review"><div><h2>오늘의 복습</h2><p>오늘 예정된 복습 {storage.getReviewsForDate().filter(r=>!r.isCompleted&&!r.isSkipped).length}개 남음</p></div><button className="btn btn-secondary" onClick={()=>setActiveView('ebbinghaus')}>복습 열기</button></section>

                <ForestPixelMap refreshTrigger={refreshTrigger} selectedDate={selectedDate} onDateSelect={handleDateSelect} dailyHost={dailyHost} />
              </div>
              <div className="hos-daily-host" ref={setDailyHost} />

            </div></div>
          </>
        }

        {/* Global D-Day, Subject, & Supplementary Modals */}
        <DDayModal isOpen={showDDayModal} onClose={() => setShowDDayModal(false)} />
        <SubjectModal isOpen={showSubjectModal} onClose={() => setShowSubjectModal(false)} />
        <SupplementaryModal isOpen={showSupplementaryModal} onClose={() => setShowSupplementaryModal(false)} />
        <SleepReminder />
        {thoughtGuideOpen && <ThoughtGuide reminders={thoughtReminders} onClose={() => setThoughtGuideOpen(false)} />}
      </div>
    </>
  );
}

export default App;

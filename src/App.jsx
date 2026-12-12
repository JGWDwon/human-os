import './stage6.css';
import { Sun, Moon } from 'lucide-react';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Settings, BarChart2, Zap, Trophy, Download, Upload, X, Sparkles, BookOpen, Target, RotateCw, Bookmark } from 'lucide-react';
import confetti from 'canvas-confetti';
import PomodoroTracker from './components/PomodoroTracker';
import ForestPixelMap from './components/ForestPixelMap';
import InsightsDashboard from './components/InsightsDashboard';
import EbbinghausPlanner from './components/EbbinghausPlanner';
import DDayModal from './components/DDayModal';
import SubjectModal from './components/SubjectModal';
import SupplementaryModal from './components/SupplementaryModal';
import { storage } from './utils/storage';
import TierBadge from './components/TierBadge';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const RelayPanel = lazy(() => import('./components/RelayPanel.jsx'));
const relayEnabled = import.meta.env.VITE_HUMANOS_RELAY_ENABLED === '1';

function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('humanos_ui_theme_v12') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  useEffect(() => { document.documentElement.dataset.hosTheme = theme; try { localStorage.setItem('humanos_ui_theme_v12', theme); } catch {} }, [theme]);
  const [activeView, setActiveView] = useState('main'); // 'main' | 'ebbinghaus' | 'insights' | 'settings'
  const [coachJump, setCoachJump] = useState(0);
  const coachRef = useRef(null);
  useEffect(() => {
    if (coachJump && activeView === 'main' && coachRef.current) {
      const section = coachRef.current;
      section.querySelector('details')?.setAttribute('open', '');
      section.scrollIntoView({block:'start'});
      section.focus({preventScroll:true});
    }
  }, [coachJump, activeView]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
  });
  const [xpInfo, setXpInfo] = useState(() => {
    const profile = storage.getUserProfile();
    return storage.getLevelInfo(profile.totalXP);
  });

  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [levelUpModal, setLevelUpModal] = useState(null);
  const [milestoneToast, setMilestoneToast] = useState(null);
  const [showTierModal, setShowTierModal] = useState(false);
  const [showDDayModal, setShowDDayModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showSupplementaryModal, setShowSupplementaryModal] = useState(false);
  const [pendingSlotsCount, setPendingSlotsCount] = useState(() => {
    return storage.getSupplementarySlots().filter(s => !s.isCompleted).length;
  });
  const [dDays, setDDays] = useState(() => storage.getDDays());
  const fileInputRef = useRef(null);

  useEffect(() => {
    const handleXpUpdate = () => {
      const profile = storage.getUserProfile();
      setXpInfo(storage.getLevelInfo(profile.totalXP));
    };

    const handleLevelUp = () => { handleXpUpdate(); };

    const handleMilestone = () => { handleXpUpdate(); };

    window.addEventListener('xp-updated', handleXpUpdate);
    window.addEventListener('level-up', handleLevelUp);
    window.addEventListener('milestone-achieved', handleMilestone);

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
      window.removeEventListener('xp-updated', handleXpUpdate);
      window.removeEventListener('level-up', handleLevelUp);
      window.removeEventListener('milestone-achieved', handleMilestone);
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
        if ('caches' in window) {
          const cacheKeys = await caches.keys();
          await Promise.all(cacheKeys.map(k => caches.delete(k)));
        }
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
        if (json.version) {
          storage.importData(json);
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
          <nav className="hos6-nav">
            <button aria-label="나의 공부방" title="나의 공부방" aria-current={activeView === 'main' ? 'page' : undefined} onClick={() => setActiveView('main')}><Target size={20}/><span>나의 공부방</span></button>
            <button aria-label="에빙하우스 복습" title="에빙하우스 복습" aria-current={activeView === 'ebbinghaus' ? 'page' : undefined} onClick={() => setActiveView('ebbinghaus')}><BookOpen size={20}/><span>에빙하우스 복습</span></button>
            <button aria-label="보충 슬롯" title="보충 슬롯" onClick={() => setShowSupplementaryModal(true)}><Bookmark size={20}/><span>보충 슬롯</span>{pendingSlotsCount > 0 && <strong className="hos6-count">{pendingSlotsCount}</strong>}</button>
            <button aria-label="성장 리포트" title="성장 리포트" aria-current={activeView === 'insights' ? 'page' : undefined} onClick={() => setActiveView('insights')}><BarChart2 size={20}/><span>성장 리포트</span></button>
            {relayEnabled && <button aria-label="AI 코칭 · PC 연결" title="AI 코칭 · PC 연결" onClick={() => {setActiveView('main'); setCoachJump(v => v + 1);}}><Sparkles size={20}/><span>AI 코칭 · PC 연결</span></button>}
            <button aria-label="환경 설정" title="환경 설정" aria-current={activeView === 'settings' ? 'page' : undefined} onClick={() => setActiveView('settings')}><Settings size={20}/><span>환경 설정</span></button>
          </nav>
          <div className="hos6-sidebar-foot">개인 학습 공간<br/>학습기록용 · HUMAN-OS</div>
        </aside>
        <header className="hos6-header">
          <div className="hos6-header-top"><div><p className="hos6-eyebrow">MY LEARNING SPACE</p><h1>{({main:'나의 공부방',ebbinghaus:'에빙하우스 복습',insights:'성장 리포트',settings:'환경 설정'})[activeView]}</h1><p className="hos6-date">{todayFormatted}</p></div><div className="hos-toolbar"><button type="button" className="hos-theme" onClick={() => setTheme(v => v === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? '일반 모드로 전환' : '다크 모드로 전환'}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}<span>{theme === 'dark' ? '일반 모드' : '다크 모드'}</span></button><button onClick={handleApplyUpdate} className="btn btn-secondary hos6-refresh"><RotateCw size={18}/>{updateAvailable ? '업데이트 준비' : '새로고침'}</button></div></div>
          <div className="hos-status-row">

            <button type="button" className="hos-exam-card" onClick={() => setShowDDayModal(true)}><Target size={22}/>{dDays.map((d,idx)=><div key={d.id || idx}><span className="hos-label">{d.label}</span><strong>{calcDDay(d.targetDate) || '-'}</strong></div>)}</button>
          </div>
        </header>

        {/* Milestone Toast */}
        {activeView === 'insights' && milestoneToast && (
          <div style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: 'linear-gradient(135deg, #065f46, #047857)',
            color: "var(--text-primary)",
            padding: '0.75rem 1.25rem',
            borderRadius: '12px',
            boxShadow: "none",
            border: '1px solid #34d399',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            zIndex: 9998,
            animation: 'slideUp 0.3s ease-out'
          }}>
            <span style={{ fontSize: '1.4rem' }}>{milestoneToast.icon}</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{milestoneToast.label}</div>
              <div style={{ fontSize: "0.875rem", color: "var(--hos-green)" }}>+{milestoneToast.bonus} XP 보너스 획득!</div>
            </div>
          </div>
        )}

        {/* Level Up Celebration Modal */}
        {activeView === 'insights' && levelUpModal && (
          <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10,16,25,.68)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}>
            <div style={{
              background: 'linear-gradient(145deg, #1e1b4b, #0f172a)',
              border: `2px solid ${levelUpModal.tierColor || '#f59e0b'}`,
              borderRadius: '20px',
              padding: '2rem 1.75rem',
              maxWidth: '420px',
              width: '100%',
              textAlign: 'center',
              boxShadow: `0 0 40px ${levelUpModal.tierColor || 'rgba(245, 158, 11, 0.4)'}`,
              animation: 'popIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
            }}>
              <div style={{
                margin: '0 auto 1.25rem auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <TierBadge level={levelUpModal.newLevel} size={88} showGlow={true} />
              </div>

              <span style={{
                background: levelUpModal.tierColor || '#f59e0b',
                color: '#000',
                padding: '0.2rem 0.8rem',
                borderRadius: '20px',
                fontSize: "0.875rem",
                fontWeight: 800,
                letterSpacing: '1px'
              }}>
                LEVEL UP!
              </span>

              <h2 style={{ fontSize: '1.8rem', fontWeight: 900, color: "var(--text-primary)", margin: '0.75rem 0 0.25rem 0' }}>
                Lv.{levelUpModal.newLevel} 달성!
              </h2>

              <p style={{ fontSize: '1.05rem', color: levelUpModal.tierColor || '#fbbf24', fontWeight: 700, margin: '0 0 1rem 0' }}>
                {levelUpModal.title}
              </p>

              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: '0 0 1.75rem 0' }}>
                포기하지 않고 쌓아올린 집중의 시간들이 실질적인 성장으로 결실을 맺었습니다! 다음 랭크를 향해 힘차게 달려보세요.
              </p>

              <button
                onClick={() => setLevelUpModal(null)}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '0.8rem',
                  fontSize: '1rem',
                  fontWeight: 800,
                  background: `linear-gradient(90deg, ${levelUpModal.tierColor || '#f59e0b'}, #f97316)`,
                  border: 'none',
                  borderRadius: '10px',
                  color: '#000',
                  boxShadow: "none",
                  cursor: 'pointer'
                }}
              >
                계속해서 집중하기 ✨
              </button>
            </div>
          </div>
        )}

        {/* Tier Badge Guide Modal */}
        {showTierModal && (
          <div style={{
            position: 'fixed', inset: 0,
            background: 'rgba(10,16,25,.68)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem'
          }}>
            <div className="glass-panel animate-fade-in" style={{
              maxWidth: '480px', width: '100%', background: "var(--hos-subtle)", border: "1px solid var(--panel-border)",
              borderRadius: '20px', padding: '1.75rem', boxShadow: "none"
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: "var(--text-primary)", display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Sparkles size={20} color="var(--accent-primary)" /> 랭크 배지 도감
                </h3>
                <button onClick={() => setShowTierModal(false)} className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }}>
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {[
                  { level: 2, name: '브론즈 (Bronze)', range: 'Lv.1 ~ Lv.9', desc: '시작하는 도전자 · 습관 형성', color: '#cd7f32' },
                  { level: 15, name: '실버 (Silver)', range: 'Lv.10 ~ Lv.29', desc: '열정 수험생 · 흔들림 없는 러너', color: '#94a3b8' },
                  { level: 45, name: '골드 (Gold)', range: 'Lv.30 ~ Lv.69', desc: '정예 합격권 · 고수 회독러', color: '#f59e0b' },
                  { level: 85, name: '플래티넘 (Platinum)', range: 'Lv.70 ~ Lv.119', desc: '절대 집중자 · 회독 장인', color: '#06b6d4' },
                  { level: 120, name: '그랜드 마스터 (Master)', range: 'Lv.120+', desc: '최종 합격 · 예비 세무사', color: '#c084fc' }
                ].map(t => {
                  const isCurrent = (t.name.includes('브론즈') && xpInfo.level < 10) ||
                                    (t.name.includes('실버') && xpInfo.level >= 10 && xpInfo.level < 30) ||
                                    (t.name.includes('골드') && xpInfo.level >= 30 && xpInfo.level < 70) ||
                                    (t.name.includes('플래티넘') && xpInfo.level >= 70 && xpInfo.level < 120) ||
                                    (t.name.includes('마스터') && xpInfo.level >= 120);

                  return (
                    <div
                      key={t.name}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.85rem',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '10px',
                        background: isCurrent ? "var(--hos-subtle)" : "var(--hos-subtle)",
                        border: isCurrent ? `1.5px solid ${t.color}` : "1px solid var(--panel-border)"
                      }}
                    >
                      <TierBadge level={t.level} size={42} showGlow={isCurrent} />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: t.color }}>
                            {t.name} {isCurrent && <span style={{ fontSize: "0.875rem", background: t.color, color: '#000', padding: '0.05rem 0.4rem', borderRadius: '8px', marginLeft: '0.4rem' }}>내 랭크</span>}
                          </span>
                          <span style={{ fontSize: "0.875rem", color: 'var(--text-muted)' }}>{t.range}</span>
                        </div>
                        <div style={{ fontSize: "0.875rem", color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                          {t.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MAIN VIEWS & CONTENT AREA */}
        {/* ========================================================================= */}
        {activeView === 'insights' ? (
          <><InsightsDashboard onClose={() => setActiveView('main')} /><details className="hos-disclosure hos-rank-detail"><summary>기존 성장 기록 · 레벨 및 XP</summary><button className="btn btn-secondary" onClick={() => setShowTierModal(true)}><TierBadge level={xpInfo.level} size={28}/> Lv.{xpInfo.level} {xpInfo.title.split('(')[0]} · {xpInfo.progressPercent}% · 배지 도감</button></details></>
        ) : activeView === 'ebbinghaus' ? (
          <EbbinghausPlanner onClose={() => setActiveView('main')} />
        ) : activeView === 'settings' ? (
          <div className="glass-panel animate-fade-in hos-settings" style={{ marginBottom: '1rem', background: "var(--hos-subtle)", border: '1px solid var(--accent-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings size={20} color="var(--accent-secondary)" /> 환경 설정
              </h3>
              <button onClick={() => setActiveView('main')} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem' }}>닫기</button>
            </div>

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
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <button 
                  onClick={() => {
                    if(window.confirm('과거의 모든 뽀모도로 기록을 긁어모아 내 경험치(XP)와 레벨을 정확하게 재계산합니다. 진행하시겠습니까?')) {
                      storage.recalculateTotalXP();
                      window.dispatchEvent(new CustomEvent('xp-updated'));
                      window.dispatchEvent(new CustomEvent('cloud-sync-needed'));
                      alert('과거 기록을 바탕으로 경험치가 완벽하게 복구되었습니다!');
                    }
                  }}
                  className="btn btn-primary"
                  style={{ padding: '0.5rem 0.8rem', fontSize: '0.85rem', flex: 1 }}
                >
                  ✨ 잃어버린 경험치(XP) 복구하기
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={() => {
                    if(window.confirm('선택된 날짜의 뽀모도로 공부 기록을 초기화하시겠습니까? (획득한 경험치도 차감됩니다)')) {
                      const rawData = localStorage.getItem('human_os_pomodoro_v1');
                      if (rawData) {
                        const data = JSON.parse(rawData);
                        if (data[selectedDate]) {
                          const minsToSubtract = data[selectedDate].totalMinutes || 0;
                          if (minsToSubtract > 0) {
                            storage.addXP(-minsToSubtract);
                            window.dispatchEvent(new CustomEvent('xp-updated'));
                          }
                          delete data[selectedDate];
                          localStorage.setItem('human_os_pomodoro_v1', JSON.stringify(data));
                          window.dispatchEvent(new CustomEvent('cloud-sync-needed'));
                        }
                      }
                      setRefreshTrigger(prev => prev + 1);
                      alert('해당 날짜의 기록이 초기화되었습니다.');
                    }
                  }}
                  className="btn btn-secondary"
                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', flex: 1 }}
                >
                  오늘 하루 초기화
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
        ) : (
          /* ========================================================================= */
          /* MAIN VIEW: 1:1 SIDE-BY-SIDE (타이머 & 캘린더 한눈에 보기) */
          /* ========================================================================= */
          <>
            <div className="hos6-home-grid">
              {/* Left Column: Pomodoro Timer */}
              <div className="hos-focus-column">
                <PomodoroTracker 
                  selectedDate={selectedDate} 
                  onUpdate={triggerRefresh} 
                  onOpenSupplementary={() => setShowSupplementaryModal(true)} 
                />
              </div>
              
              {/* Right Column: Calendar Forest (4h/6h/8h Study Goal Pixel Map) */}
              <div className="hos-context-column"><section className="glass-panel hos-home-review"><div><h2>오늘의 복습</h2><p>오늘 예정된 복습 {storage.getReviewsForDate().filter(r=>!r.isCompleted&&!r.isSkipped).length}개 남음</p></div><button className="btn btn-secondary" onClick={()=>setActiveView('ebbinghaus')}>복습 열기</button></section>

                <ForestPixelMap refreshTrigger={refreshTrigger} selectedDate={selectedDate} onDateSelect={handleDateSelect} />
              </div>
            </div>
            {relayEnabled && <section ref={coachRef} tabIndex={-1} className="hos6-coach" aria-label="AI 코칭 및 PC 연결"><h2>AI 코칭 소식</h2><Suspense fallback={<p>PC 연결 준비 중…</p>}><RelayPanel openRequest={coachJump} /></Suspense></section>}
          </>
        )}

        {/* Global D-Day, Subject, & Supplementary Modals */}
        <DDayModal isOpen={showDDayModal} onClose={() => setShowDDayModal(false)} />
        <SubjectModal isOpen={showSubjectModal} onClose={() => setShowSubjectModal(false)} />
        <SupplementaryModal isOpen={showSupplementaryModal} onClose={() => setShowSupplementaryModal(false)} />
      </div>
    </>
  );
}

export default App;

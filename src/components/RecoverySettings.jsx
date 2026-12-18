import { useEffect, useState } from 'react';
import { RULES } from '../utils/recovery.mjs';
import { allowRecoveryNotifications, recoveryNotificationPermission } from '../utils/recoveryNotifications';
import { GUIDE_LIBRARY, RULE_LABELS } from './recoveryGuides.js';

function valueOrNull(form, key) {
  const value = form.get(key);
  return value ? Number(value) : null;
}

function GuideEditor({ guides, settings, commit }) {
  const [guideId, setGuideId] = useState(guides[0].id);
  const guide = guides.find(item => item.id === guideId) || guides[0];
  const custom = guide.id.startsWith('local-');
  const action = settings.edits[guide.id] || guide.action;
  const hideable = !custom && !RULES.includes(guide.id);
  return (
    <details className="recovery-details recovery-guide-editor">
      <summary>대응법 관리</summary>
      <form className="recovery-form" key={guide.id + action} onSubmit={async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = form.get('action').trim();
        if (!text) return;
        await commit(previous => custom ? {
          ...previous, custom: previous.custom.map(item => item.id === guide.id ? { ...item, action: text } : item)
        } : { ...previous, edits: { ...previous.edits, [guide.id]: text } });
      }}>
        <label>편집할 상황<select value={guide.id} onChange={event => setGuideId(event.target.value)}>
          {guides.map(item => <option key={item.id} value={item.id}>{item.label || item.title}{settings.hiddenGuides.includes(item.id) ? ' (숨김)' : ''}</option>)}
        </select></label>
        <label>지금 할 행동<textarea name="action" required maxLength={180} rows={3} defaultValue={action} /></label>
        <div className="recovery-actions">
          <button type="submit" className="btn btn-secondary">문구 저장</button>
          {!custom && action !== guide.action && <button type="button" className="recovery-text-button" onClick={() => commit(previous => {
            const edits = { ...previous.edits };
            delete edits[guide.id];
            return { ...previous, edits };
          })}>기본 문구</button>}
          {hideable && <button type="button" className="recovery-text-button" onClick={() => commit(previous => ({
            ...previous, hiddenGuides: previous.hiddenGuides.includes(guide.id)
              ? previous.hiddenGuides.filter(id => id !== guide.id) : [...previous.hiddenGuides, guide.id],
          }))}>{settings.hiddenGuides.includes(guide.id) ? '상황 다시 표시' : '상황 숨기기'}</button>}
          {custom && <button type="button" className="recovery-text-button" onClick={() => commit(previous => ({
            ...previous, custom: previous.custom.filter(item => item.id !== guide.id),
          }))}>내 대응법 삭제</button>}
        </div>
      </form>
      <details className="recovery-details">
        <summary>내 대응법 추가</summary>
        <form className="recovery-form" onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const title = data.get('title').trim();
          const action = data.get('action').trim();
          if (!title || !action) return;
          const id = 'local-' + crypto.randomUUID();
          if (await commit(previous => ({ ...previous, custom: [...previous.custom, { id, title, action }] }))) {
            form.reset();
            setGuideId(id);
          }
        }}>
          <label>상황 이름<input name="title" maxLength={36} required /></label>
          <label>지금 할 행동<textarea name="action" maxLength={180} rows={2} required /></label>
          <button type="submit" className="btn btn-secondary" disabled={settings.custom.length >= 8}>내 대응법 추가</button>
          {settings.custom.length >= 8 && <small>내 대응법은 8개까지 저장할 수 있어요.</small>}
        </form>
      </details>
    </details>
  );
}

export default function RecoverySettings({ settings, changeSettings }) {
  const [status, setStatus] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(null);
  const [requestingNotification, setRequestingNotification] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const refreshPermission = async () => {
      const permission = await recoveryNotificationPermission().catch(() => 'unavailable');
      if (active) setNotificationPermission(permission);
    };
    refreshPermission();
    window.addEventListener('focus', refreshPermission);
    document.addEventListener('visibilitychange', refreshPermission);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshPermission);
      document.removeEventListener('visibilitychange', refreshPermission);
    };
  }, []);
  const commit = async update => {
    setBusy(true);
    try {
      await changeSettings(update);
      setStatus('이 기기에 저장했어요.');
      return true;
    } catch {
      setStatus('저장하지 못했어요. 다시 시도해 주세요.');
      return false;
    } finally { setBusy(false); }
  };
  const forecastGuides = [...GUIDE_LIBRARY, ...settings.custom];
  const settingsKey = JSON.stringify([settings.enabled, ...RULES.map(rule => settings[rule]), settings.wakeLimit,
    settings.sleepMin, settings.studyMin, settings.gapMin, settings.expectedPercent, settings.dailyDeclinePercent, settings.expectedByGuide]);
  const allowAlerts = async () => {
    setRequestingNotification(true);
    try {
      setNotificationPermission(await allowRecoveryNotifications());
    } catch { setNotificationPermission('unavailable'); }
    finally { setRequestingNotification(false); }
  };
  return (
    <div className="recovery-settings">
      <section className="glass-panel recovery-panel">
        <h2>기록 기반 안내</h2>
        <p>기준에 맞는 기록을 확인하면 회복지원이 자동으로 켜져요.</p>
        <form className="recovery-form" key={settingsKey} onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          commit(previous => ({
            ...previous, enabled: form.has('enabled'),
            ...Object.fromEntries(RULES.map(rule => [rule, form.has(rule)])),
            wakeLimit: form.get('wakeLimit'), sleepMin: valueOrNull(form, 'sleepMin'),
            studyMin: valueOrNull(form, 'studyMin'), gapMin: valueOrNull(form, 'gapMin'),
            expectedPercent: valueOrNull(form, 'expectedPercent'),
            dailyDeclinePercent: valueOrNull(form, 'dailyDeclinePercent'),
            expectedByGuide: Object.fromEntries(forecastGuides.map(guide => [
              guide.id, valueOrNull(form, `forecast-${guide.id}`),
            ]).filter(([, percent]) => percent !== null)),
          }));
        }}>
          <label className="recovery-check recovery-main-toggle"><input name="enabled" type="checkbox" defaultChecked={settings.enabled} /> 기록 기반 안내 사용</label>
          <div className="recovery-rule-list">
            <div className="recovery-rule-setting">
              <label className="recovery-check"><input name="wake" type="checkbox" defaultChecked={settings.wake} /> {RULE_LABELS.wake} 안내</label>
              <label>평소 기상 범위의 마지막 시각<input name="wakeLimit" type="time" defaultValue={settings.wakeLimit} /></label>
            </div>
            <div className="recovery-rule-setting">
              <label className="recovery-check"><input name="sleep" type="checkbox" defaultChecked={settings.sleep} /> {RULE_LABELS.sleep} 안내</label>
              <label>취침~기상 최소 구간 (분)<input name="sleepMin" type="number" min="1" max="1439" defaultValue={settings.sleepMin ?? ''} placeholder="예 420" /></label>
            </div>
            <div className="recovery-rule-setting">
              <label className="recovery-check"><input name="study" type="checkbox" defaultChecked={settings.study} /> {RULE_LABELS.study} 안내</label>
              <div className="recovery-setting-pair">
                <label>안내 기준 (분)<input name="studyMin" type="number" min="1" max="720" required defaultValue={settings.studyMin} /></label>
                <label>다시 세는 공백 (분)<input name="gapMin" type="number" min="1" max="720" required defaultValue={settings.gapMin} /></label>
              </div>
              <small>같은 과목의 복습·자습만 합산해요. 짧은 휴식은 이어지고, 강의 수강이 끼면 다시 세어요.</small>
            </div>
            <div className="recovery-rule-setting">
              <label className="recovery-check"><input name="meal" type="checkbox" defaultChecked={settings.meal} /> {RULE_LABELS.meal} 안내</label>
              <small>식사 타이머의 빠른 선택 메뉴를 등록 식단으로 사용해요.</small>
            </div>
          </div>
          <label className="recovery-forecast-setting">기본 점선 예상치 (%)
            <input name="expectedPercent" type="number" min="0" max="100" required defaultValue={settings.expectedPercent} />
          </label>
          <label className="recovery-forecast-setting">변수가 없는 다음 날의 감소율 (%)
            <input name="dailyDeclinePercent" type="number" min="1" max="100" required defaultValue={settings.dailyDeclinePercent} />
          </label>
          <details className="recovery-details">
            <summary>변수별 점선 예상치 설정</summary>
            <p>빈칸은 기본값을 사용해요. 첫 변수에 평소 공부시간의 비율을 적용하고, 이후 변수일에는 전날 예상치에 비율을 적용해요. 같은 날 변수가 겹치면 가장 낮은 비율을 써요.</p>
            <div className="recovery-forecast-grid">
              {forecastGuides.map(guide => <label key={guide.id}>{guide.label || guide.title} (%)
                <input type="number" min="0" max="100" name={`forecast-${guide.id}`}
                  defaultValue={settings.expectedByGuide[guide.id] ?? ''} placeholder={String(settings.expectedPercent)} />
              </label>)}
            </div>
          </details>
          <p className="recovery-local-note">안내 기록과 내 대응법은 이 기기에만 저장돼요.</p>
          <div className="recovery-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>안내 설정 저장</button>
            <div className="recovery-form-status" role="status">{status}</div>
          </div>
        </form>
        {notificationPermission && notificationPermission !== 'granted' && <div className="recovery-actions">
          {notificationPermission !== 'unavailable' && <button type="button" className="btn btn-secondary" disabled={requestingNotification} onClick={allowAlerts}>기기 알림 허용</button>}
          {notificationPermission === 'denied' && <small role="status">기기 알림을 사용하려면 시스템 설정에서 허용해 주세요.</small>}
          {notificationPermission === 'unavailable' && <small role="status">앱 안에서 안내를 확인할 수 있어요.</small>}
        </div>}
        <GuideEditor guides={[...GUIDE_LIBRARY, ...settings.custom]} settings={settings} commit={commit} />
      </section>
    </div>
  );
}

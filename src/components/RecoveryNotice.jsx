import { Shield } from 'lucide-react';
import { RULE_LABELS, conditionFact } from './recoveryGuides.js';

export default function RecoveryNotice({ recovery, onOpen }) {
  const { noticeRules, evaluation, dismiss, defer, changeSettings } = recovery;
  const firstRule = noticeRules[0];
  const facts = noticeRules.map(rule => conditionFact(rule, evaluation[rule]));
  return (
    <section className="recovery-notice" aria-label="회복지원 안내">
      <div className="recovery-notice-copy" role="status">
        <Shield size={18} aria-hidden="true" />
        <div><strong>회복지원이 자동으로 켜졌어요</strong><p>{facts.join(' · ')}</p></div>
      </div>
      <div className="recovery-notice-actions">
        <button type="button" className="btn btn-secondary" onClick={() => onOpen(firstRule, noticeRules)}>대응법 보기</button>
        <button type="button" className="recovery-text-button" onClick={defer}>나중에 보기</button>
        <details className="recovery-notice-options">
          <summary aria-label="회복지원 안내 옵션">⋮</summary>
          <div>
            <button type="button" className="btn btn-secondary" onClick={dismiss}>안내 닫기</button>
            {noticeRules.map(rule => (
              <button key={rule} type="button" className="btn btn-secondary" onClick={async () => {
                try { await changeSettings(previous => ({ ...previous, [rule]: false })); }
                catch { onOpen('settings'); }
              }}>{RULE_LABELS[rule]} 안내 끄기</button>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}

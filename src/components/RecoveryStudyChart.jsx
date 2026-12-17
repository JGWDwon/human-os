import { RECOVERY_COMPARISON_MINUTES, durationText } from '../utils/recovery.mjs';
import { RULE_LABELS } from './recoveryGuides.js';

function clockAt(value) {
  return new Date(value * 60000).toISOString().slice(11, 16);
}

function ComparisonBar({ label, minutes, period }) {
  return (
    <div className="recovery-comparison-bar">
      <span>{label}</span>
      <div className="recovery-bar-track" aria-hidden="true">
        {minutes != null && <span data-period={period} style={{ width: `${minutes / RECOVERY_COMPARISON_MINUTES * 100}%` }} />}
      </div>
      <strong>{minutes == null ? '집계 중' : minutes ? durationText(minutes) : '기록 0분'}</strong>
    </div>
  );
}

export default function RecoveryStudyChart({ comparison }) {
  return (
    <section className="glass-panel recovery-panel recovery-study-chart" aria-labelledby="recovery-chart-title">
      <div className="recovery-panel-heading">
        <h2 id="recovery-chart-title">안내 전후 실제 공부시간</h2>
        <small>최근 30일 · 최대 8건</small>
      </div>
      {comparison.length ? <>
        <p>안내 시각 전후 2시간에 저장된 집중 기록을 비교해요. 공부 흐름을 돌아보는 자료예요.</p>
        <ol className="recovery-comparison">
          {comparison.map(({ date, minute, items, opened, before, after }) => (
            <li key={`${date}:${minute}`}>
              <div className="recovery-comparison-caption">
                <strong>{items.map(item => RULE_LABELS[item.rule]).filter((label, index, list) => list.indexOf(label) === index).join(' · ')}</strong>
                <small>{date.slice(5).replace('-', '.')} {clockAt(minute)} · {opened ? '대응법 열어봄' : '대응법 열기 기록 없음'}</small>
              </div>
              <div className="recovery-bar-pair">
                <ComparisonBar label="이전" minutes={before} period="before" />
                <ComparisonBar label="이후" minutes={after} period="after" />
              </div>
            </li>
          ))}
        </ol>
      </> : <p>아직 비교할 안내 기록이 없어요. 기록 기반 안내가 표시되면 앞뒤 2시간의 집중 기록이 여기에 모여요.</p>}
    </section>
  );
}

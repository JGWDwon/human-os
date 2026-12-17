import { useState } from 'react';
import { durationText } from '../utils/recovery.mjs';
import { RULE_LABELS } from './recoveryGuides.js';

const shortDate = date => date?.slice(5).replace('-', '.');
const totalText = minutes => minutes == null ? '기록 없음' : durationText(minutes);

function DayLines({ day, expectedPercent }) {
  const { baseline, baselineDate, actual, expected, date, ongoing } = day;
  return (
    <figure className="recovery-study-lines">
      <figcaption className="recovery-study-legend">
        <span data-line="actual">실제 뽀모도로 기록 <strong>{totalText(actual)}</strong></span>
        <span data-line="expected">평소의 {expectedPercent}%로 가정 <strong>{expected == null ? '비교 기록 필요' : durationText(expected)}</strong></span>
      </figcaption>
      {baseline != null && <StudyPlot baseline={baseline} actual={actual} expected={expected} />}
      <dl className="recovery-study-axis">
        <div><dt>평소 {shortDate(baselineDate)}</dt><dd>{totalText(baseline)}</dd></div>
        <div><dt>변수 발생 {shortDate(date)}</dt><dd>{baseline != null ? '평소 공부시간을 출발점으로' : '이전 비교 기록 없음'}</dd></div>
        <div><dt>대응 이후 {ongoing ? '오늘 누적' : '당일 합계'}</dt><dd>{totalText(actual)}</dd></div>
      </dl>
    </figure>
  );
}

function StudyPlot({ baseline, actual, expected }) {
  const highest = Math.max(60, Math.ceil(Math.max(baseline, actual || 0, expected) / 60) * 60);
  const y = value => 152 - value * 128 / highest;
  const start = y(baseline);
  return (
    <svg viewBox="0 0 480 163" preserveAspectRatio="none" role="img" aria-label="평소 공부시간을 공통 출발점으로 두고, 변수 발생일부터 실제 공부시간과 가정한 공부시간이 갈라집니다. 각 값은 그래프 아래에 표시됩니다.">
      {Array.from({ length: 5 }, (_, index) => {
        const height = y(highest * index / 4);
        return <path key={index} className="recovery-gridlines" d={`M18 ${height} H462`} />;
      })}
      <path className="recovery-gridlines" d="M240 17 V152" />
      <path className="recovery-reference-line" d={`M80 ${start} H240`} />
      {actual != null && <path className="recovery-impact-help" d={`M240 ${start} L400 ${y(actual)}`} />}
      <path className="recovery-impact-cost" d={`M240 ${start} L400 ${y(expected)}`} />
      <circle className="recovery-branch-dot" cx="240" cy={start} r="4" />
    </svg>
  );
}

export default function RecoveryStudyChart({ comparison, expectedPercent }) {
  const [selected, setSelected] = useState('');
  const day = comparison.find(item => item.date === selected) || comparison[0];
  return (
    <section className="glass-panel recovery-panel recovery-study-chart" aria-labelledby="recovery-chart-title">
      <div className="recovery-panel-heading">
        <h2 id="recovery-chart-title">변수가 생긴 날의 공부시간</h2>
        {comparison.length > 1 && <label className="recovery-date-choice">
          변수 발생일 <select value={day.date} onChange={event => setSelected(event.target.value)}>
            {comparison.map(item => <option key={item.date} value={item.date}>{shortDate(item.date)}</option>)}
          </select>
        </label>}
      </div>
      {day ? <>
        <p>{[...day.rules.map(rule => RULE_LABELS[rule]), day.manual && '수동 시작',
          day.opened && '대응법 확인'].filter(Boolean).join(' · ')}</p>
        <DayLines day={day} expectedPercent={expectedPercent} />
        <small>평소는 이전 30일 중 변수 기록이 없고 공부시간이 남아 있는 가장 최근 날이에요. 점선은 비교를 위한 가정값이에요.</small>
      </> : <p>변수가 감지되거나 수동으로 회복지원을 켜면 해당 날짜의 뽀모도로 합계를 여기에 표시해요.</p>}
    </section>
  );
}

import { useState } from 'react';
import { durationText, recoveryStudyDays, recoveryStudyTimeline } from '../utils/recovery.mjs';
import { minute } from '../utils/time-model.mjs';
import { RULE_LABELS } from './recoveryGuides.js';

const EXAMPLES = [
  { label: '평소 → 변수 → 변수 → 평소', rules: [null, 'wake', 'meal', null], totals: [420, 330, 360, 440] },
  { label: '평소 → 변수 → 평소 → 변수', rules: [null, 'sleep', null, 'delay'], totals: [420, 300, 450, 390] },
  { label: '평소 → 평소 → 변수 → 변수', rules: [null, null, 'unexpected', 'study'], totals: [390, 450, 365, 330] },
];
const DATES = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
const KIND_LABELS = { normal: '평소', variable: '변수', missing: '미기록' };
const shortDate = date => date?.slice(5).replace('-', '.');
const totalText = minutes => minutes == null ? '기록 없음' : durationText(minutes);

function makeExample(example, fallback, forecast) {
  const records = Object.fromEntries(DATES.map((date, index) => [date, { totalMinutes: example.totals[index] }]));
  const events = example.rules.flatMap((rule, index) => {
    if (!rule) return [];
    const date = DATES[index];
    const manual = !Object.hasOwn(RULE_LABELS, rule);
    return [{ date, minute: minute(date, '09:00'), items: manual ? [] : [{ rule }], manual,
      manualEntries: manual ? [{ guide: rule, reason: '' }] : [], opened: true }];
  });
  const comparison = recoveryStudyDays(events, records, DATES.at(-1), fallback, forecast);
  return recoveryStudyTimeline(comparison, records, DATES.at(-1), DATES.length)
    .map(day => ({ ...day, ongoing: false }));
}

function StudyPlot({ days }) {
  const width = days.length * 100;
  const highest = Math.max(60, Math.ceil(Math.max(...days.map(day => Math.max(day.actual || 0, day.expected || 0))) / 60) * 60);
  const x = index => index * 100 + 50;
  const y = value => 142 - value * 119 / highest;
  const segment = (position, before, after) => `M${x(position - 1)} ${y(before)} L${x(position)} ${y(after)}`;
  return (
    <svg viewBox={`0 0 ${width} 152`} preserveAspectRatio="none" role="img"
      aria-label="날짜별 실제 뽀모도로 공부시간과 변수일 예상치를 비교한 그래프">
      {Array.from({ length: 5 }, (_, index) => (
        <path key={index} className="recovery-gridlines" d={`M0 ${y(highest * index / 4)} H${width}`} />
      ))}
      {days.map((day, index) => {
        const previous = days[index - 1];
        const forecastStart = previous?.kind === 'variable' ? previous.expected : previous?.actual;
        return <g key={day.date}>
          {day.kind === 'variable' && <path className="recovery-gridlines" d={`M${x(index)} 17 V142`} />}
          {day.actual != null && <>
            {previous?.actual != null && <path className="recovery-impact-help" d={segment(index, previous.actual, day.actual)} />}
            <circle className="recovery-point-actual" cx={x(index)} cy={y(day.actual)} r="3" />
          </>}
          {day.expected != null && <>
            {forecastStart != null && <path className="recovery-impact-cost" d={segment(index, forecastStart, day.expected)} />}
            <circle className="recovery-point-expected" cx={x(index)} cy={y(day.expected)} r="3" />
          </>}
        </g>;
      })}
    </svg>
  );
}

function DaySummary({ day, guides }) {
  if (!day) return null;
  const label = id => RULE_LABELS[id] || guides.find(guide => guide.id === id)?.label ||
    guides.find(guide => guide.id === id)?.title || '수동 입력';
  return (
    <div className="recovery-day-summary" aria-live="polite">
      <strong>{shortDate(day.date)} · {KIND_LABELS[day.kind]}{day.ongoing ? ' · 오늘 누적' : ''}</strong>
      <span>실제 {totalText(day.actual)}</span>
      {day.kind === 'variable' && <>
        {day.rules.length > 0 && <span>자동 감지 · {day.rules.map(label).join(', ')}</span>}
        {day.manual && <span>수동 입력{day.manualEntries.length ? ` · ${day.manualEntries.map(entry => label(entry.guide)).join(', ')}` : ''}</span>}
        {day.manualEntries.filter(entry => entry.reason).map(entry => (
          <span className="recovery-reason-text" key={entry.guide}>{label(entry.guide)} · {entry.reason}</span>
        ))}
        <span>예상 {day.expected == null ? '비교 기록 없음' :
          `${durationText(day.expected)} (평소 ${shortDate(day.baselineDate)}의 ${day.percent}%)`}</span>
      </>}
    </div>
  );
}

export default function RecoveryStudyChart({ timeline, guides, expectedPercent, expectedByGuide }) {
  const [example, setExample] = useState(null);
  const [range, setRange] = useState(7);
  const [selected, setSelected] = useState('');
  const days = example === null ? timeline.slice(-range) : makeExample(EXAMPLES[example], expectedPercent, expectedByGuide);
  const day = days.find(item => item.date === selected) || [...days].reverse().find(item => item.kind === 'variable') || days.at(-1);
  const choose = value => { setExample(value); setSelected(''); };
  return (
    <section className="glass-panel recovery-panel recovery-study-chart" aria-labelledby="recovery-chart-title">
      <div className="recovery-panel-heading">
        <h2 id="recovery-chart-title">평소와 변수일의 공부시간</h2>
        <div className="recovery-choices" aria-label="그래프 자료 선택">
          <button type="button" className="btn btn-secondary" aria-pressed={example === null} onClick={() => choose(null)}>내 기록</button>
          <button type="button" className="btn btn-secondary" aria-pressed={example !== null} onClick={() => choose(0)}>패턴 예시</button>
        </div>
      </div>
      {example === null
        ? <label className="recovery-date-choice">표시 기간 <select value={range} onChange={event => setRange(Number(event.target.value))}>
            <option value={4}>최근 4일</option><option value={7}>최근 7일</option><option value={14}>최근 14일</option>
          </select></label>
        : <div className="recovery-choices" aria-label="평소와 변수 조합">
            {EXAMPLES.map((item, index) => <button key={item.label} type="button" className="btn btn-secondary"
              aria-pressed={example === index} onClick={() => choose(index)}>{item.label}</button>)}
          </div>}
      {example !== null && <small>흐름을 확인하는 가상 기록이에요.</small>}
      <div className="recovery-study-legend"><span data-line="actual">실제 뽀모도로 기록</span><span data-line="expected">변수일 예상치</span></div>
      {days.some(item => item.actual != null || item.expected != null) ? <>
        <div className="recovery-plot-scroll">
          <div className="recovery-study-lines" style={{ minWidth: days.length * 58 }}>
            <StudyPlot days={days} />
            <div className="recovery-chart-days" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map(item => <button key={item.date} type="button" aria-pressed={day?.date === item.date}
                onClick={() => setSelected(item.date)}>
                <strong>{shortDate(item.date)}</strong><span>{KIND_LABELS[item.kind]}</span><small>{totalText(item.actual)}</small>
              </button>)}
            </div>
          </div>
        </div>
        <DaySummary day={day} guides={guides} />
      </> : <p>표시할 공부 기록이 없어요. 패턴 예시에서 평소와 변수일이 이어지는 흐름을 볼 수 있어요.</p>}
      <small>예상치는 변수 기록이 없는 최근 공부일을 기준으로 계산해요. 날짜를 누르면 그날의 기록을 볼 수 있어요.</small>
    </section>
  );
}

import { useState } from 'react';
import { durationText, RECOVERY_RESET_BASELINE_PERCENT, RECOVERY_RESET_DAYS, recoveryStudyDays, recoveryStudyTimeline } from '../utils/recovery.mjs';
import { minute } from '../utils/time-model.mjs';
import { RULE_LABELS } from './recoveryGuides.js';

const VARIABLE_LABELS = {
  wake: '기상 지연', sleep: '수면 구간 미달', meal: '등록 식단 외 식사',
  study: '연속 공부', delay: '계획 지연', unexpected: '갑작스러운 일정',
};
const EXAMPLE_FORECASTS = { wake: 80, meal: 90, sleep: 70, delay: 80, unexpected: 65, study: 85 };
const EXAMPLES = [
  { rules: [null, 'wake', 'meal', null], totals: [420, 330, 360, 440] },
  { rules: [null, 'sleep', null, 'delay'], totals: [420, 300, 450, 390] },
  { rules: [null, null, 'unexpected', 'study'], totals: [390, 450, 365, 330] },
];
const DATES = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
const KIND_LABELS = { normal: '평소', variable: '변수', missing: '미기록' };
const shortDate = date => date?.slice(5).replace('-', '.');
const totalText = minutes => minutes == null ? '기록 없음' : durationText(minutes);
function guideLabel(id, guides) {
  return VARIABLE_LABELS[id] || guides.find(guide => guide.id === id)?.label ||
    guides.find(guide => guide.id === id)?.title || '수동 입력';
}

function dayLabel(day, guides) {
  if (day.kind !== 'variable') return KIND_LABELS[day.kind];
  const names = [...new Set([...day.rules, ...day.manualEntries.map(entry => entry.guide)].map(id => guideLabel(id, guides)))];
  return names.length > 1 ? `${names[0]} 외 ${names.length - 1}건` : names[0] || '수동 입력';
}

function makeExample(example, fallback, forecast, dailyDeclinePercent) {
  const records = Object.fromEntries(DATES.map((date, index) => [date, { totalMinutes: example.totals[index] }]));
  const events = example.rules.flatMap((rule, index) => {
    if (!rule) return [];
    const date = DATES[index];
    const manual = !Object.hasOwn(RULE_LABELS, rule);
    return [{ date, minute: minute(date, '09:00'), items: manual ? [] : [{ rule }], manual,
      manualEntries: manual ? [{ guide: rule, reason: '' }] : [], opened: true }];
  });
  const comparison = recoveryStudyDays(events, records, DATES.at(-1), fallback, { ...EXAMPLE_FORECASTS, ...forecast });
  return recoveryStudyTimeline(comparison, records, DATES.at(-1), DATES.length, dailyDeclinePercent)
    .map(day => ({ ...day, ongoing: false }));
}

function StudyPlot({ days }) {
  const width = days.length * 100;
  const highest = Math.max(60, Math.ceil(Math.max(...days.map(day => Math.max(day.actual || 0, day.expected || 0))) / 60) * 60);
  const x = index => index * 100 + 50;
  const y = value => 142 - value * 119 / highest;
  const segment = (from, to, before, after) => `M${x(from)} ${y(before)} L${x(to)} ${y(after)}`;
  return (
    <svg viewBox={`0 0 ${width} 152`} preserveAspectRatio="none" role="img"
      aria-label="회복지원 사용 이후 실제 공부시간과 새 변수가 생길 때마다 시작하는 미사용 예상선을 비교한 그래프">
      {Array.from({ length: 5 }, (_, index) => (
        <path key={index} className="recovery-gridlines" d={`M0 ${y(highest * index / 4)} H${width}`} />
      ))}
      {days.map((day, index) => {
        const previous = days[index - 1];
        const forecastFrom = previous?.expected != null ? index - 1 :
          day.forecastBaselineDate ? days.findIndex(item => item.date === day.forecastBaselineDate) : -1;
        const forecastStart = days[forecastFrom]?.expected ?? days[forecastFrom]?.actual;
        const actualLine = day.afterRecovery ? 'recovery-impact-help' : 'recovery-reference-line';
        return <g key={day.date}>
          {day.kind === 'variable' && <path className="recovery-gridlines" d={`M${x(index)} 17 V142`} />}
          {day.actual != null && <>
            {previous?.actual != null && <path className={actualLine} d={segment(index - 1, index, previous.actual, day.actual)} />}
            <circle className={day.afterRecovery ? 'recovery-point-actual' : 'recovery-point-reference'} cx={x(index)} cy={y(day.actual)} r="3" />
          </>}
          {day.expected != null && <>
            {forecastStart != null && <path className="recovery-impact-cost" d={segment(forecastFrom, index, forecastStart, day.expected)} />}
            <circle className="recovery-point-expected" cx={x(index)} cy={y(day.expected)} r="3" />
          </>}
        </g>;
      })}
    </svg>
  );
}

function DaySummary({ day, guides }) {
  if (!day) return null;
  const label = id => guideLabel(id, guides);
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
        {day.expected == null && <span>미사용 예상치를 계산할 평소 기록이 없어요.</span>}
      </>}
      {day.expected != null && <span>미사용 예상 {durationText(day.expected)} ({day.forecastBaselineDate
        ? `평소 ${shortDate(day.forecastBaselineDate)}의 ${day.forecastPercent}%`
        : `전날 예상치의 ${day.forecastPercent}%`})</span>}
      {day.forecastReset && <span>실제 기록이 회복 기준에 도달해 점선을 멈췄어요.</span>}
    </div>
  );
}

export default function RecoveryStudyChart({ timeline, guides, expectedPercent, expectedByGuide, dailyDeclinePercent }) {
  const [example, setExample] = useState(null);
  const [range, setRange] = useState(7);
  const [selected, setSelected] = useState('');
  const days = example === null ? timeline.slice(-range) :
    makeExample(EXAMPLES[example], expectedPercent, expectedByGuide, dailyDeclinePercent);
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
            {EXAMPLES.map((item, index) => {
              const label = item.rules.map(id => id ? guideLabel(id, guides) : '평소').join(' → ');
              return <button key={label} type="button" className="btn btn-secondary"
                aria-pressed={example === index} onClick={() => choose(index)}>{label}</button>;
            })}
          </div>}
      {example !== null && <small>가상 기록이에요. 변수 옆 숫자는 점선에 적용한 비율이고, 직접 설정한 비율이 있으면 그 값을 써요.</small>}
      <div className="recovery-study-legend">
        <span data-line="reference">사용 전 실제 기록</span>
        <span data-line="actual">회복지원 사용 이후 실제 기록</span>
        <span data-line="expected">회복지원 미사용 가정</span>
      </div>
      {days.some(item => item.actual != null || item.expected != null) ? <>
        <div className="recovery-plot-scroll">
          <div className="recovery-study-lines" style={{ minWidth: days.length * 58 }}>
            <StudyPlot days={days} />
            <div className="recovery-chart-days" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map(item => <button key={item.date} type="button" aria-pressed={day?.date === item.date}
                onClick={() => setSelected(item.date)}>
                <strong>{shortDate(item.date)}</strong><span>{dayLabel(item, guides)}{item.kind === 'variable'
                  && item.expected != null ? ` · ${item.forecastPercent}%` : ''}</span><small>{totalText(item.actual)}</small>
              </button>)}
            </div>
          </div>
        </div>
        <DaySummary day={day} guides={guides} />
      </> : <p>표시할 공부 기록이 없어요. 패턴 예시에서 평소와 변수일이 이어지는 흐름을 볼 수 있어요.</p>}
      <small>첫 변수는 평소 공부시간을 기준으로, 그다음부터는 전날 예상치를 기준으로 계산해요. 변수 기록이 없는 다음 날에도 {dailyDeclinePercent}%씩 줄어든다고 가정해요.</small>
      <small>변수 없는 날에 실제 공부시간이 시작 전 평소의 {RECOVERY_RESET_BASELINE_PERCENT}% 이상으로 {RECOVERY_RESET_DAYS}일 연속 유지되면 점선을 멈춰요. 다음 변수부터 새로 계산해요.</small>
    </section>
  );
}

function ImpactChart() {
  return (
    <figure className="recovery-diagram">
      <h3>변수 이후의 부담은 줄일 수 있어요</h3>
      <svg viewBox="0 0 420 178" role="img" aria-label="두 예시가 변수 발생까지 함께 내려갑니다. 이후 한 경로는 추가 부담으로 더 내려가고, 다른 경로는 다음 행동이나 휴식을 고르며 부담을 줄일 여지를 보여줍니다.">
        <path className="recovery-gridlines" d="M18 28H402 M18 74H402 M18 120H402 M18 160H402 M135 20V160 M257 20V160" />
        <path className="recovery-impact-shared" d="M24 38 L136 82" />
        <path className="recovery-impact-cost" d="M136 82 L260 122 L393 151" />
        <path className="recovery-impact-help" d="M136 82 L260 82 L393 62" />
        <circle className="recovery-impact-point" cx="136" cy="82" r="5" />
      </svg>
      <div className="recovery-chart-phases" aria-hidden="true"><span>평소</span><span>변수 발생</span><span>이후 대응</span></div>
      <div className="recovery-chart-legend">
        <span className="recovery-legend-cost">만회 압박이 더해질 때</span>
        <span className="recovery-legend-help">다음 행동이나 휴식을 고를 때</span>
      </div>
      <figcaption>이해를 돕는 예시예요. 실제 상태나 회복 효과를 측정한 값은 없어요.</figcaption>
    </figure>
  );
}

function CarryoverChart() {
  return (
    <figure className="recovery-diagram">
      <h3>다음 날에도 여파가 남을 수 있어요</h3>
      <svg viewBox="0 0 420 180" role="img" aria-label="체감 HP 비유. 100에서 0으로 떨어진 후 다음 날 97, 다시 0 이후 80, 다시 0 이후 60으로 이어집니다. 실제 측정값이 아닙니다.">
        <path className="recovery-gridlines" d="M18 22H402 M18 84H402 M18 146H402" />
        <path className="recovery-impact-cost" d="M32 27 L147 31 L262 51 L377 75" />
        <path className="recovery-impact-help" d="M32 27 L89 144 L147 31 L204 144 L262 51 L319 144 L377 75" />
        <g className="recovery-svg-labels"><text x="22" y="19">100</text><text x="137" y="23">97</text><text x="252" y="43">80</text><text x="367" y="67">60</text></g>
      </svg>
      <div className="recovery-chart-phases recovery-chart-four" aria-hidden="true"><span>시작</span><span>다음 날</span><span>다음 날</span><span>다음 날</span></div>
      <figcaption>사용자가 설명한 HP 비유입니다. 실제 상태나 회복 효과를 측정한 그래프가 아닙니다.</figcaption>
    </figure>
  );
}

function ScheduleDiagram() {
  return (
    <figure className="recovery-diagram">
      <h3>영향을 받은 일정만 조정해요</h3>
      <div className="recovery-schedule">
        <div><strong>하루가 다 밀린 느낌</strong><ol><li data-state="muted">완료도 흐려짐</li><li data-state="late">일정 지연</li><li data-state="muted">다음 일정도 포기</li></ol></div>
        <div><strong>지연된 일정만 따로 보기</strong><ol><li data-state="done">완료 유지</li><li data-state="late">이 일정만 조정</li><li data-state="plan">다음 일정 확인</li></ol></div>
      </div>
      <figcaption>실제 일정에 적용하기 전의 예시예요.</figcaption>
    </figure>
  );
}

export default function RecoveryDiagram({ type = 'impact' }) {
  if (type === 'schedule') return <ScheduleDiagram />;
  if (type === 'carryover') return <CarryoverChart />;
  return <ImpactChart />;
}

import {useId, useState} from 'react';
import FinanceFlowcharts from './FinanceFlowcharts';
import original from '../../docs/1471430_패턴회계학_최종운영지침.md?raw';

const days = [
  {day:1, time:60, title:'패턴기출을 끝까지 풀기', detail:'등록한 문제를 모두 해설을 보지 않고 손으로 풀고, 문제마다 풀이 결과를 표시해요.'},
  {day:4, time:120, title:'패턴기출 → 객관식 첫 풀이', detail:'패턴기출을 다시 풀어요. 혼자 풀 수 있으면 바인더에 패턴을 적고 해당 객관식 문제를 모두 한 번 풀며 교재에 ○·△·×를 표시해요.'},
  {day:7, time:60, title:'객관식 △·×만 복습', detail:'지난 패턴기출 ○는 패턴을 먼저 떠올려요. △·×·—는 손으로 다시 풀어요. 객관식 교재의 △·×만 다시 풀어요. 패턴기출 15분, 객관식 45분이 기본이에요.'},
  {day:14, time:45, title:'객관식 ×만 복습', detail:'지난 패턴기출 ○는 바인더를 덮고 3분 안에 패턴을 떠올려요. △·×·—는 다시 풀어요. 객관식 교재의 ×만 다시 풀고 아래 조건을 채우면 2차 연습서를 시작해요.'},
  {day:30, time:30, title:'패턴을 마지막으로 확인하기', detail:'Day 14처럼 확인해요. 조건을 충족한 패턴은 2차 연습서를 이어 풀고, 아직 혼자 못 푸는 패턴기출은 다음 복습에 남겨요.'},
];

function SecondStage({financial}) {
  return <details className="finance-guide-detail">
    <summary>2차 연습서는 언제 시작하나요?</summary>
    <p>Day 14부터 아래 세 가지를 모두 확인해요.</p>
    <ul>
      <li>오늘 바인더나 해설을 보지 않고 패턴을 떠올릴 수 있어요.</li>
      <li>이번과 바로 전 복습에서 등록한 패턴기출이 모두 ○예요.</li>
      <li>{financial ? '이 패턴의 객관식 짝수·홀수 문제 풀이를 모두 끝내고 × 문제를 모두 혼자 풀 수 있어요.' : '이 패턴의 객관식 첫 풀이·마킹을 끝내고 × 문제를 모두 혼자 풀 수 있어요.'}</li>
    </ul>
    <p>조건을 충족하면 2차 연습서에서 중요한 패턴의 대표 1~2문제를 풀어요. 객관식이 남았다면 풀던 곳부터 마저 풀어요.</p>
  </details>;
}

function ReviewDays({subject}) {
  const financial = subject === '재무';
  return <>
    <ol className="finance-guide-flow finance-guide-days" aria-label="복습일 순서">
      {days.map(({day,time,title,detail}) => <li key={day}>
        <div className="finance-guide-day"><strong>Day {day}</strong>{!financial && <span>{time}분</span>}</div>
        <div><h4>{financial && day === 4 ? '객관식 짝수 풀기' : financial && day === 7 ? '객관식 홀수 풀기' : title}</h4><p>{financial && day === 4 ? '패턴기출을 다시 풀고, 혼자 풀 수 있는 패턴의 객관식 짝수 문제를 풀어요. 모두 풀면 짝수 완료를 체크해요.' : financial && day === 7 ? '지난 패턴기출 ○는 패턴을 떠올리고 △·×·—는 다시 풀어요. 객관식 홀수 문제를 모두 풀면 홀수 완료를 체크해요.' : detail}</p></div>
      </li>)}
    </ol>
    <p>{financial ? '복습 타이머는 실제 집중시간만 누적해요. 객관식 체크 기록은 다음 복습에서도 확인할 수 있어요.' : '표시된 시간은 목표예요. 시간이 지나도 같은 회차에서 초과 복습을 이어 할 수 있고 실제 집중시간은 계속 누적돼요.'}</p>
    <SecondStage financial={financial} />
  </>;
}

function SolveFlow({showSolveChart, subject}) {
  return <>
    <p className="finance-guide-note">객관식이나 2차 연습서에서 패턴을 잊었다면, <strong>교재 공부 잠시 멈추기</strong>를 누르고 아래 패턴기출 순서로 돌아와요. 단순 실수라면 그 문제만 다시 풀고 계속하세요.</p>
    <ol className="finance-guide-flow" aria-label="패턴기출에서 막혔을 때 순서">
      <li>
        <h4>1. 패턴기출을 해설 없이 먼저 해보기</h4>
        <p>Day 1·4는 처음부터 끝까지 손으로 풀어요. Day 7부터는 지난번 ○ 문제만 패턴을 먼저 떠올리고, 안 떠오르면 손으로 다시 풀어요.</p>
        <p className="finance-guide-result"><strong>○</strong> 첫 시도에 혼자 풀었거나, 패턴을 확인하는 회차에서 한 번에 떠올렸다면 다음 문제로 가요.</p>
      </li>
      <li>
        <h4>2. 막혔다면 이유를 확인하기</h4>
        <div className="finance-guide-branches">
          <div><strong>패턴이 기억나지 않아요</strong><p>패턴기출 해설에서 풀이 순서를 확인해요.</p></div>
          <div><strong>계산을 틀렸거나 조건을 놓쳤어요</strong><p>패턴은 알고 있으니 어디서 실수했는지만 확인해요.</p></div>
        </div>
      </li>
      <li>
        <h4>3. 해설을 덮고 다시 풀기</h4>
        <div className="finance-guide-branches">
          <div><strong>△　오늘 혼자 다시 풀었어요</strong><p>패턴기출에 △를 남겨요. 객관식이나 2차 연습서를 멈췄었다면 ‘교재 공부 이어 하기’를 눌러 풀던 곳으로 돌아가요.</p></div>
          <div><strong>{subject === '재무' ? '×　끝내 풀지 못했어요' : '×　시간 안에 못 풀었어요'}</strong><p>오늘은 여기까지 하고 다음 복습일에 다시 풀어요. 건드리지 못한 문제는 —로 표시해요.</p></div>
        </div>
      </li>
    </ol>
    <p className="finance-guide-note">교재를 잠시 멈추거나 다시 시작해도 이미 남긴 ○나 △는 그대로예요.</p>
    <div><button className="btn btn-secondary" type="button" onClick={showSolveChart}>이 내용을 도형 순서도로 보기</button></div>
  </>;
}

function RecordHelp({subject}) {
  return <div className="finance-guide-record">
    <section>
      <h4>{subject === '재무' ? '객관식 진행 상태' : '객관식 첫 풀이·마킹 완료'}</h4>
      <p>{subject === '재무' ? 'Day 1은 미진입이에요. Day 4 짝수 문제를 모두 풀면 짝수 완료, Day 7 홀수 문제를 모두 풀면 홀수 완료를 체크하세요. Day 14·30에는 이전 체크 기록을 확인할 수 있어요.' : '해당 패턴의 객관식을 모두 한 번 풀고 문제 옆에 ○(혼자 맞힘), △(헷갈림 또는 힌트로 해결), ×(틀림 또는 모름)를 수기로 표시했다면 체크해요. Day 7에는 △·×만, Day 14에는 ×만 다시 풀어요.'}</p>
      <p>Day 14부터는 × 문제를 모두 혼자 풀 수 있을 때만 2차 연습서 시작 조건을 체크해요. × 문제가 없으면 체크할 수 있어요.</p>
    </section>
    <section>
      <h4>오늘 바인더에 메모했어요</h4>
      <p>Day 1에는 따로 적지 않아요. Day 4부터 패턴(풀이 순서), 놓치기 쉬운 조건, 반복한 실수 중 오늘 적거나 고친 것이 있다면 체크해요. 적을 게 없으면 건너뛰어도 돼요.</p>
      <p className="finance-guide-example">예시 · 재평가모형 패턴을 한 줄로 쓰고, 자주 놓치는 조건에 밑줄을 그어요.</p>
    </section>
  </div>;
}

const sections = [
  {key:'days', label:'복습일마다 할 일', Content:ReviewDays},
  {key:'solve', label:'패턴기출에서 막혔을 때', Content:SolveFlow},
  {key:'record', label:'체크하는 법', Content:RecordHelp},
  {key:'chart', label:'도형 순서도', Content:FinanceFlowcharts},
];

export default function FinanceGuide({initialSection = 'days', headingRef, subject = '재무'}) {
  const id = useId();
  const [active,setActive] = useState(initialSection);
  const [initialChart,setInitialChart] = useState(0);
  const {label,Content} = sections.find(section => section.key === active);
  return <section className="finance-tile finance-guide" aria-label="학습 가이드">
    <h3 ref={headingRef} tabIndex={-1}>{subject} 복습 가이드</h3>
    <p className="finance-guide-note"><strong>패턴</strong>은 문제를 푸는 순서예요. <strong>패턴기출</strong>은 패턴 회계학 교재에서 그 패턴에 딸린 기출이에요. 교재에 맞춰 2문제 또는 3문제를 등록해요.</p>
    <nav className="finance-days" aria-label="학습 가이드 메뉴">
      {sections.map(({key,label: name}) => <button className="btn btn-secondary" key={key} type="button"
        aria-current={key===active ? 'true' : undefined} aria-controls={id} onClick={() => {setInitialChart(0);setActive(key);}}>{name}</button>)}
    </nav>
    <div id={id} className="finance-guide-content" role="region" aria-label={label}>
      <Content subject={subject} initialChart={initialChart} showSolveChart={() => {setInitialChart(1);setActive('chart');}} />
    </div>
    <details className="finance-guide-detail"><summary>{subject === '재무' ? '이전 공통 지침 보기 (재무는 위의 최신 규칙 적용)' : '자세한 원래 지침 보기'}</summary>
      <p className="finance-guide-note">원래 지침의 ‘와꾸’는 이 화면에서 말하는 ‘패턴(풀이 순서)’이에요.</p><pre>{original}</pre>
    </details>
  </section>;
}

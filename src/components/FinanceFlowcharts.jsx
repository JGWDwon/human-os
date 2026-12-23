import { useId, useState } from 'react';

const charts = [
  {
    title:'복습일 순서도',
    height:620,
    nodes:[
      {x:280,y:40,w:200,h:52,shape:'end',lines:['시작 · 강의 수강']},
      {x:280,y:123,w:492,h:64,lines:['Day 1 · 60분','등록한 패턴기출을 모두 해설 없이 풀기']},
      {x:280,y:216,w:492,h:64,lines:['Day 4 · 120분','패턴기출 → 객관식 첫 풀이·마킹']},
      {x:280,y:309,w:492,h:64,lines:['Day 7 · 60분','패턴기출 복습 후 객관식 △·×만']},
      {x:280,y:402,w:492,h:64,lines:['Day 14 · 45분','패턴 확인 → 객관식 × → 조건부 2차']},
      {x:280,y:495,w:492,h:64,lines:['Day 30 · 30분','패턴 확인 → 못 푼 패턴기출 남기기']},
      {x:280,y:579,w:200,h:52,shape:'end',lines:['정규 복습 끝']},
    ],
    arrows:[
      {path:'M280 66 V91'}, {path:'M280 155 V184'}, {path:'M280 248 V277'},
      {path:'M280 341 V370'}, {path:'M280 434 V463'}, {path:'M280 527 V553'},
    ],
    note:'객관식과 2차 연습서를 시작하는 조건은 ‘복습일마다 할 일’에서 확인할 수 있어요.',
  },
  {
    title:'패턴기출에서 막혔을 때 순서도',
    hint:'객관식이나 2차 연습서에서 패턴이 기억나지 않으면 교재 공부를 잠시 멈추고 이 순서도로 돌아와요.',
    height:685,
    nodes:[
      {x:280,y:38,w:255,h:50,shape:'end',lines:['시작 · 패턴기출 한 문제']},
      {x:280,y:111,w:356,h:54,lines:['해설 없이 먼저 해보기']},
      {x:280,y:220,w:290,h:114,shape:'decision',lines:['혼자 풀었거나','패턴을 떠올렸나요?']},
      {x:135,y:344,w:217,h:66,shape:'end',lines:['○ 기록','다음 문제로']},
      {x:425,y:344,w:242,h:88,lines:['패턴을 잊었으면','패턴기출 해설 확인','단순 실수는 원인 확인']},
      {x:425,y:437,w:242,h:51,lines:['해설 덮고 다시 풀기']},
      {x:280,y:535,w:290,h:98,shape:'decision',lines:['이제 혼자','풀 수 있나요?']},
      {x:135,y:641,w:242,h:66,shape:'end',lines:['△ 기록','교재 이어 풀기']},
      {x:425,y:641,w:242,h:66,shape:'end',lines:['시간이 끝나면 ×','다음에 다시 풀기']},
    ],
    arrows:[
      {path:'M280 63 V84'}, {path:'M280 138 V163'},
      {path:'M135 220 V311',label:'예',x:108,y:270},
      {path:'M425 220 V300',label:'아니오',x:478,y:267},
      {path:'M425 388 V411'},
      {path:'M425 463 V473 H280 V486'},
      {path:'M135 535 V608',label:'예',x:108,y:582},
      {path:'M425 535 V608',label:'아니오',x:478,y:582},
    ],
    note:'Day 1·4에는 패턴기출을 직접 풀어요. Day 7부터 지난번 ○는 패턴부터 떠올려요. 안 풀어 본 문제는 —로 남겨요.',
  },
];

function Shape({x,y,w,h,shape='step',lines}) {
  return <g className={'finance-chart-node finance-chart-node--' + shape}>
    {shape === 'end' ? <ellipse cx={x} cy={y} rx={w/2} ry={h/2} /> :
      shape === 'decision' ? <polygon points={[x,y-h/2,x+w/2,y,x,y+h/2,x-w/2,y].join(' ')} /> :
        <rect x={x-w/2} y={y-h/2} width={w} height={h} rx="3" />}
    <text x={x} y={y + 7.5 - (lines.length-1)*12}>
      {lines.map((line,i) => <tspan x={x} dy={i ? 24 : 0} key={line}>{line}</tspan>)}
    </text>
  </g>;
}

export default function FinanceFlowcharts({initialChart = 0, subject}) {
  const marker = useId();
  const [selected,setSelected] = useState(initialChart);
  const original = charts[selected];
  const chart = subject === '재무' ? {...original, nodes:original.nodes.map(node => {
    const [first,second] = node.lines;
    if (first.startsWith('Day ')) {
      const day = first.split(' · ')[0];
      const detail = day === 'Day 4' ? '패턴기출 → 객관식 짝수 풀이' : day === 'Day 7' ? '패턴기출 → 객관식 홀수 풀이' : second;
      return {...node, lines:[day,detail]};
    }
    return first === '시간이 끝나면 ×' ? {...node, lines:['끝내 못 풀면 ×',second]} : node;
  })} : original;
  return <section className="finance-chart" aria-label="도형으로 보는 복습 순서">
    <nav className="finance-days" aria-label="도형 순서도 선택">
      {charts.map(({title},index) => <button type="button" className="btn btn-secondary" key={title}
        aria-current={selected===index ? 'true' : undefined} onClick={() => setSelected(index)}>{title}</button>)}
    </nav>
    <div className="finance-chart-legend" aria-label="도형 뜻">
      <span><i aria-hidden="true" />시작·끝</span>
      <span><i aria-hidden="true" />할 일</span>
      <span><i aria-hidden="true" />판단</span>
    </div>
    {chart.hint && <p className="finance-guide-note">{chart.hint}</p>}
    <figure>
      <svg role="img" aria-label={chart.title} viewBox={'0 0 560 ' + chart.height}>
        <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path className="finance-chart-tip" d="M0 0 L10 5 L0 10 Z" />
        </marker></defs>
        {chart.arrows.map(({path,label,x,y}) => <g key={path}>
          <path className="finance-chart-arrow" d={path} markerEnd={'url(#' + marker + ')'} />
          {label && <text className="finance-chart-choice" x={x} y={y}>{label}</text>}
        </g>)}
        {chart.nodes.map(node => <Shape key={node.lines[0]} {...node} />)}
      </svg>
      <figcaption>{chart.note}</figcaption>
    </figure>
  </section>;
}

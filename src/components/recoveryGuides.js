export const GUIDE_LIBRARY = [
  { id: 'wake', title: '평소보다 늦게 일어났어요', label: '기상 지연', graph: 'schedule',
    principle: '일어난 시간이 늦어졌어도 나머지 일정은 하나씩 고를 수 있어요.',
    action: '지금 시작할 수 있는 공부 한 가지를 골라요.', recheck: '몸이 아직 많이 힘들면 쉬어도 괜찮아요.' },
  { id: 'sleep', title: '수면 구간이 짧아요', label: '수면 구간', graph: 'impact',
    principle: '기록된 취침과 기상 사이의 시간과 지금 느끼는 피로는 다를 수 있어요.',
    action: '몸 상태를 보고 다음 계획을 한 단계 가볍게 잡아 봐요.', recheck: '졸리거나 불편하면 휴식을 먼저 골라요.' },
  { id: 'study', title: '같은 과목을 오래 공부했어요', label: '연속 공부', graph: 'impact',
    principle: '지금 막힌 문제의 영향은 여기까지예요. 다음 과목은 새로 시작할 수 있어요.',
    action: '다음 과목을 열기 전에 잠깐 쉬어 봐요.', recheck: '피로가 크면 시간을 정해 두고 더 쉬어도 괜찮아요.' },
  { id: 'unexpected', title: '갑자기 약속이나 외출이 생겼어요', label: '갑작스러운 일정', graph: 'schedule',
    principle: '바뀐 일정에 직접 영향을 받은 부분만 조정해도 돼요.',
    action: '지금 겹친 일정 하나부터 다시 정해요.' },
  { id: 'environment', title: '공부 환경이 달라졌어요', label: '환경 변화', graph: 'schedule',
    principle: '평소와 다른 환경에서도 할 수 있는 일이 있을 수 있어요.',
    action: '지금 장소에서 바로 할 수 있는 공부 하나를 골라요.' },
  { id: 'delay', title: '예정보다 공부가 늦어졌어요', label: '계획 지연', graph: 'schedule',
    principle: '이미 마친 공부는 그대로 남아요.',
    action: '남은 일정 중 지금 시작할 수 있는 한 가지를 확인해요.' },
  { id: 'meal', title: '평소와 다른 식사를 했어요', label: '평소와 다른 식사', graph: 'impact',
    principle: '지금 몸이 편한지 살펴보고 다음 일정을 정해도 돼요.',
    action: '불편하면 편하게 쉬고, 괜찮으면 원래 일정으로 돌아가요.' },
  { id: 'body', title: '몸이 불편해요', label: '몸의 불편', graph: 'impact',
    principle: '몸이 불편할 때는 일정의 속도를 조절해도 돼요.',
    action: '다음 공부를 정하기 전에 쉬어 갈 시간을 확보해요.' },
  { id: 'hard', title: '어려운 문제 때문에 다음 과목이 부담돼요', label: '난문제·과목 전환', graph: 'impact',
    principle: '이 문제의 어려움이 다음 과목까지 이어진다고 볼 필요는 없어요.',
    action: '다음 과목에서 가볍게 시작할 첫 문제 하나만 골라요.' },
  { id: 'unknown', title: '이유는 모르겠지만 힘이 빠져요', label: '이유를 모르겠어요', graph: 'impact',
    principle: '지금 느끼는 상태로 하루 전체를 평가할 필요는 없어요.',
    action: '오늘을 평가하는 일은 잠시 미루고, 쉬기와 가벼운 공부 중 가까운 쪽을 골라요.' },
];

export const RULE_LABELS = { wake: '기상 시각', sleep: '취침~기상 구간', meal: '등록 식단 외 식사', study: '같은 과목 연속 공부' };

export function conditionFact(rule, condition) {
  if (condition.measurement == null) return '';
  if (rule === 'wake') return `기상 ${condition.measurement}`;
  if (rule === 'sleep') return `취침~기상 ${durationText(condition.measurement)}`;
  if (rule === 'meal') return `등록 식단 외 식사 ${condition.measurement}건`;
  return `${condition.subject} ${durationText(condition.measurement)}`;
}
import { durationText } from '../utils/recovery.mjs';

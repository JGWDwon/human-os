import { durationText } from '../utils/recovery.mjs';

export const GUIDE_LIBRARY = [
  { id: 'wake', title: '평소보다 늦게 일어났어요', label: '기상 지연',
    principle: '일어난 시간이 늦어졌어도 나머지 일정은 하나씩 고를 수 있어요.',
    action: '지금 시작할 수 있는 공부 한 가지를 골라요.', recheck: '몸이 아직 많이 힘들면 쉬어도 괜찮아요.' },
  { id: 'sleep', title: '수면 구간이 짧아요', label: '수면 구간',
    principle: '기록된 취침과 기상 사이의 시간과 지금 느끼는 피로는 다를 수 있어요.',
    action: '몸 상태를 보고 다음 계획을 한 단계 가볍게 잡아 봐요.', recheck: '졸리거나 불편하면 휴식을 먼저 골라요.' },
  { id: 'study', title: '같은 과목을 오래 복습했어요', label: '연속 복습·자습',
    principle: '지금 막힌 문제의 영향은 여기까지예요. 다음 과목은 새로 시작할 수 있어요.',
    action: '다음 과목을 열기 전에 잠깐 쉬어 봐요.', recheck: '피로가 크면 시간을 정해 두고 더 쉬어도 괜찮아요.' },
  { id: 'unexpected', title: '갑자기 약속이나 외출이 생겼어요', label: '갑작스러운 일정',
    principle: '바뀐 일정에 직접 영향을 받은 부분만 조정해도 돼요.',
    action: '현재 진행 중인 과목 강의를 우선적으로 하고, 강의 수에 집착하지 말고, 이후 복습 우선순위에 따라 약속이나 외출 전까지만 할 수 있는 만큼만 해요.' },
  { id: 'delay', title: '예정보다 공부가 늦어졌어요', label: '계획 지연',
    principle: '이미 마친 공부는 그대로 남아요.',
    action: '낮잠을 오래 잤거나 피곤한 상태라면 몸 상태를 체크하고, 현재 진행 중인 과목 강의를 우선적으로 해요. 강의 수에 집착하지 말고 이후 복습 우선순위에 따라 진행해요. 개발 관련 아이디어가 떠오르면 메모장에 정리한 후, 공부가 끝난 뒤 정해진 취침 전까지만 진행해요.' },
  { id: 'meal', title: '평소와 다른 식사를 했어요', label: '평소와 다른 식사',
    principle: '지금 몸이 편한지 살펴보고 다음 일정을 정해도 돼요.',
    action: '불편하면 편하게 쉬고, 괜찮으면 원래 일정으로 돌아가요.' },
  { id: 'body', title: '몸이 아파요', label: '몸아픔',
    principle: '회복이 1순위예요.',
    action: '지금 느끼는 증상과 몸 상태를 살펴봐요. 가벼운 불편이라면 공부를 멈추고 한 시간 정도 편히 눕거나 잠을 청해요. 쉬어도 아프면 의료기관에서 진료를 받아요.',
    recheck: '갑작스러운 심한 가슴 통증이나 호흡곤란처럼 응급 증상이 있으면 기다리지 말고 119에 연락해요.' },
  { id: 'hard', title: '어려운 문제를 만났어요', label: '어려운 문제 직면',
    principle: '한 문제에 쓸 시간을 정해 두면 다음 공부로 넘어가기 쉬워요.',
    action: '30분 이상 풀리지 않는 문제는 보충 슬롯에 등록하고, 하루 이상 지난 뒤 다시 봐요.' },
  { id: 'unknown', title: '이유는 모르겠지만 힘이 빠져요', label: '이유를 모르겠어요',
    principle: '지금 느끼는 상태로 하루 전체를 평가할 필요는 없어요.',
    action: '오늘을 평가하는 일은 잠시 미루고, 쉬기와 가벼운 공부 중 가까운 쪽을 골라요.' },
];

export const RULE_LABELS = { wake: '기상 시각', sleep: '취침~기상 구간', meal: '등록 식단 외 식사', study: '같은 과목 연속 복습·자습' };

export function conditionFact(rule, condition) {
  if (condition.measurement == null) return '';
  if (rule === 'wake') return `기상 ${condition.measurement}`;
  if (rule === 'sleep') return `취침~기상 ${durationText(condition.measurement)}`;
  if (rule === 'meal') return `등록 식단 외 식사 ${condition.measurement}건`;
  return `${condition.subject} ${durationText(condition.measurement)}`;
}

// Automated Verification Script for Anti-Escape System
const fs = require('fs');
const path = require('path');

// Mock localStorage and window
const store = {};
global.localStorage = {
  getItem: (key) => store[key] !== undefined ? store[key] : null,
  setItem: (key, val) => { store[key] = String(val); },
  removeItem: (key) => { delete store[key]; },
  clear: () => { for (const k in store) delete store[k]; }
};

global.window = {
  dispatchEvent: () => {},
  addEventListener: () => {},
  removeEventListener: () => {}
};
global.CustomEvent = function(name, detail) { this.name = name; this.detail = detail; };

// Load storage.js
const storageCode = fs.readFileSync(path.resolve(__dirname, '../src/utils/storage.js'), 'utf8');

// Replace ES module exports with CommonJS export for Node testing
let cjsCode = storageCode
  .replace("import { inferBedDateType } from './time-model.mjs';", "const { inferBedDateType } = require('../src/utils/time-model.mjs');")
  .replace(/export\s+const\s+(\w+)\s*=/g, 'const $1 =')
  .replace(/export\s+function\s+(\w+)/g, 'function $1');

cjsCode += '\nmodule.exports = { storage, STORAGE_KEYS, calculateSleepDuration };';

const m = { exports: {} };
const fn = new Function('module', 'exports', 'require', cjsCode);
fn(m, m.exports, require);
const { storage, STORAGE_KEYS } = m.exports;

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  }
}

console.log('=== TEST SUITE: Human OS 도피 원천 봉쇄 시스템 검증 ===\n');

// -------------------------------------------------------------
// Test 1: 휴가 쿼터 & 소급 적용 금지 검증
// -------------------------------------------------------------
console.log('--- 1. 휴가 쿼터 & 잠금장치 테스트 ---');

// 1.1 소급 적용 금지: 기존 11월 휴가 데이터 (countsTowardQuota 없음)
const legacyVacations = [
  { id: 'vac_old_1', startDate: '2026-11-15', endDate: '2026-11-17', days: 3, reason: '기존 휴가' },
  { id: 'vac_old_2', startDate: '2026-11-20', endDate: '2026-11-20', days: 1, reason: '기존 휴가 2' }
];
localStorage.setItem('human_os_vacations_v1', JSON.stringify(legacyVacations));

const quotaNov = storage.getMonthlyVacationQuota('2026-11');
assert(quotaNov.max === 4, '월 최대 쿼터는 4일');
assert(quotaNov.used === 0, '소급 적용 금지: 기존 11월 휴가는 쿼터에 차감되지 않음 (used: 0)');
assert(quotaNov.remaining === 4, '현재 잔여 쿼터는 4 / 4일에서 시작');

// 1.2 당일 휴가 원천 차단
const todayMock = new Date('2026-11-21T14:00:00');
const sameDayCheck = storage.canRegisterVacation('2026-11-21', '2026-11-21', todayMock);
assert(sameDayCheck.allowed === false, '오늘 날짜(당일) 휴가 등록은 원천 차단됨');

// 1.3 과거 날짜 차단
const pastCheck = storage.canRegisterVacation('2026-11-19', '2026-11-19', todayMock);
assert(pastCheck.allowed === false, '과거 날짜 휴가 등록은 차단됨');

// 1.4 전날 밤 22:00 이전 사전 예약제 검증
// A) 11/21 14:00 (22시 이전) -> 11/22 내일 휴가 예약 가능
const preCheckAllowed = storage.canRegisterVacation('2026-11-22', '2026-11-22', new Date('2026-11-21T14:00:00'));
assert(preCheckAllowed.allowed === true, '전날 14:00 (22:00 이전)에는 내일 휴가 예약 허용');

// B) 11/21 22:30 (22시 이후) -> 11/22 내일 휴가 예약 불가
const preCheckBlocked = storage.canRegisterVacation('2026-11-22', '2026-11-22', new Date('2026-11-21T22:30:00'));
assert(preCheckBlocked.allowed === false, '전날 22:30 (22:00 이후)에는 내일 휴가 예약 차단 (마감)');

// C) 11/21 22:30 -> 11/23 모레 휴가 예약은 가능
const preCheckD2 = storage.canRegisterVacation('2026-11-23', '2026-11-23', new Date('2026-11-21T22:30:00'));
assert(preCheckD2.allowed === true, '전날 22:30에도 모레(D+2) 휴가 예약은 허용');

// 1.5 월 4회 단일 쿼터 차감 및 초과 등록 차단
const reg1 = storage.addVacation('2026-11-24', '2026-11-24', '병원 방문', new Date('2026-11-21T14:00:00'));
assert(reg1.success === true, '1일 휴가 신규 등록 성공');

const quotaAfter1 = storage.getMonthlyVacationQuota('2026-11');
assert(quotaAfter1.used === 1, '신규 등록 후 쿼터 사용 1일');
assert(quotaAfter1.remaining === 3, '신규 등록 후 잔여 쿼터 3일');

const reg2 = storage.addVacation('2026-11-26', '2026-11-28', '가족 행사', new Date('2026-11-21T14:00:00'));
assert(reg2.success === true, '3일 휴가 신규 등록 성공');

const quotaAfter2 = storage.getMonthlyVacationQuota('2026-11');
assert(quotaAfter2.used === 4, '쿼터 4일 모두 소진');
assert(quotaAfter2.remaining === 0, '잔여 쿼터 0일');

// 쿼터 초과 등록 시도 차단
const reg3 = storage.addVacation('2026-11-29', '2026-11-29', '추가 휴식', new Date('2026-11-21T14:00:00'));
assert(reg3.success === false, '쿼터 소진 후 추가 휴가 등록은 원천 차단됨');

// 1.6 JSON 백업 스키마 검증
const allData = storage.getAllData();
const exportedVacations = JSON.parse(allData.vacations);
const newVacObj = exportedVacations.find(v => v.startDate === '2026-11-24');
assert(newVacObj.date === '2026-11-24', 'JSON 백업: date 필드 정상 저장');
assert(!!newVacObj.reservedAt, 'JSON 백업: reservedAt 사전예약 타임스탬프 정상 저장');
assert(newVacObj.countsTowardQuota === true, 'JSON 백업: 신규 휴가는 countsTowardQuota: true');
const oldVacObj = exportedVacations.find(v => v.startDate === '2026-11-15');
assert(oldVacObj.countsTowardQuota === false, 'JSON 백업: 기존 휴가는 countsTowardQuota: false (소급 미적용)');

console.log('\n--- 2. 유연한 최저 방어 미션 배너 테스트 ---');

// -------------------------------------------------------------
// Test 2: 최저 방어선 배너 상태 검증
// -------------------------------------------------------------
const testDate = '2026-11-21';

// 2.1 오늘 복습 3개 중 1개 완료 -> defenseStatus: "none"
const mockLectures = [
  {
    id: 'lec_1',
    subject: '셈회',
    title: '원가관리',
    createdAt: '2026-11-14',
    reviews: [
      { id: 'rev_1_7', dayOffset: 7, targetDate: testDate, isCompleted: true, completedAt: '2026-11-21T10:00:00' },
      { id: 'rev_1_14', dayOffset: 14, targetDate: '2026-11-28', isCompleted: false }
    ]
  },
  {
    id: 'lec_2',
    subject: '행소',
    title: '행정심판',
    createdAt: '2026-11-17',
    reviews: [
      { id: 'rev_2_4', dayOffset: 4, targetDate: testDate, isCompleted: false, completedAt: null }
    ]
  }
];
localStorage.setItem('human_os_lectures_v1', JSON.stringify(mockLectures));

const statusPartial = storage.getDailyDefenseStatus(testDate);
assert(statusPartial.status === 'none', '복습 미완료 상태: defenseStatus는 none');
assert(statusPartial.isStep1Cleared === false, '1단계 최저 방어선 미달성');

// 2.2 오늘 복습 2개 모두 완료 -> defenseStatus: "review_cleared" (1단계 최저 방어선 돌파)
mockLectures[1].reviews[0].isCompleted = true;
mockLectures[1].reviews[0].completedAt = '2026-11-21T11:00:00';
localStorage.setItem('human_os_lectures_v1', JSON.stringify(mockLectures));

const statusStep1 = storage.getDailyDefenseStatus(testDate);
assert(statusStep1.status === 'review_cleared', '복습 100% 완료: defenseStatus는 review_cleared (최저 방어선 돌파)');
assert(statusStep1.isStep1Cleared === true, '1단계 최저 방어선 달성');
assert(statusStep1.isStep2Cleared === false, '2단계는 아직 미달성');

// dailyLogs에 defenseStatus 저장 확인
const dailyLogsStep1 = storage.getDailyLogs();
assert(dailyLogsStep1[testDate]?.defenseStatus === 'review_cleared', 'dailyLogs에 defenseStatus: review_cleared 저장됨');

// 2.3 오늘 새 강의 수강 + 1일차 복습 완료 -> defenseStatus: "full_cleared" (1·2단계 완전 정복)
const newTodayLecture = {
  id: 'lec_today',
  subject: '세법학',
  title: '국세기본법 1장',
  createdAt: testDate,
  reviews: [
    { id: 'rev_today_1', dayOffset: 1, targetDate: testDate, isCompleted: true, completedAt: '2026-11-21T14:00:00' }
  ]
};
mockLectures.push(newTodayLecture);
localStorage.setItem('human_os_lectures_v1', JSON.stringify(mockLectures));

const statusStep2 = storage.getDailyDefenseStatus(testDate);
assert(statusStep2.status === 'full_cleared', '새 강의 수강 + 1일차 복습 완료: defenseStatus는 full_cleared (오늘 목표 완전 정복)');
assert(statusStep2.isStep2Cleared === true, '2단계 정상 주행 달성');

const dailyLogsStep2 = storage.getDailyLogs();
assert(dailyLogsStep2[testDate]?.defenseStatus === 'full_cleared', 'dailyLogs에 defenseStatus: full_cleared 저장됨');

console.log('\n--- 3. 15분 서킷 브레이커 원클릭 타이머 테스트 ---');

// -------------------------------------------------------------
// Test 3: 15분 서킷 브레이커 세션 기록 검증
// -------------------------------------------------------------
// 3.1 서킷 브레이커 세션 기록 (isCircuitBreaker: true)
const cbSession = storage.logStudySession(
  testDate,
  'focus',
  '15:00',
  '15:15',
  15,
  '세법학',
  'review',
  'completed',
  true // isCircuitBreaker
);

assert(cbSession.isCircuitBreaker === true, '서킷 브레이커 세션 객체에 isCircuitBreaker: true 저장');
assert(cbSession.durationMins === 15, '정상 학습 시간 15분 기록');

// 3.2 일반 세션 기록 (isCircuitBreaker: false/생략)
const normalSession = storage.logStudySession(
  testDate,
  'focus',
  '15:30',
  '16:00',
  30,
  '세법학',
  'lecture',
  'completed'
);

assert(!normalSession.isCircuitBreaker, '일반 세션은 isCircuitBreaker 플래그 없음');

// 3.3 studySessions 전체 조회 시 플래그 유지 확인
const allSessions = storage.getDailySessions(testDate);
const foundCb = allSessions.find(s => s.id === cbSession.id);
assert(foundCb?.isCircuitBreaker === true, 'studySessions 로컬 스토리지에 isCircuitBreaker: true 정상 보존');

// -------------------------------------------------------------
// Test 4: 막힌 문제 보충슬롯 과거 날짜순(오래된 등록순) 정렬 검증
// -------------------------------------------------------------
console.log('\n--- 4. 막힌 문제 보충슬롯 과거 날짜순 정렬 테스트 ---');

store[STORAGE_KEYS.SUPPLEMENTARY_SLOTS] = JSON.stringify([
  { id: 'slot_3', title: '문제3 (오늘)', date: '2026-11-24', createdAt: '2026-11-24T10:00:00Z', isCompleted: false },
  { id: 'slot_1', title: '문제1 (가장 오래된 과거)', date: '2026-11-18', createdAt: '2026-11-18T09:00:00Z', isCompleted: false },
  { id: 'slot_2', title: '문제2 (중간 과거)', date: '2026-11-20', createdAt: '2026-11-20T14:00:00Z', isCompleted: false }
]);

const sortedSlots = storage.getSupplementarySlots();
assert(sortedSlots.length === 3, '보충 슬롯 3개 조회 성공');
assert(sortedSlots[0].id === 'slot_1', '가장 오래된 과거(11월 18일) 문제가 1번째로 정렬됨');
assert(sortedSlots[1].id === 'slot_2', '중간 과거(11월 20일) 문제가 2번째로 정렬됨');
assert(sortedSlots[2].id === 'slot_3', '최근 날짜(11월 24일) 문제가 3번째로 정렬됨');

// -------------------------------------------------------------
// Test 5: 당일 긴급휴가 (오늘 1일 한정 · 월 2회) 검증
// -------------------------------------------------------------
console.log('\n--- 5. 당일 긴급휴가(월 2회 · 1일 한정) 테스트 ---');

localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify([]));
const emgDay = new Date('2026-12-08T10:00:00');
const emgCheck1 = storage.canRegisterEmergencyVacation(emgDay);
assert(emgCheck1.allowed === true && emgCheck1.days === 1 && emgCheck1.date === '2026-12-08', '당일 긴급휴가 사용 가능 (1일 한정)');

const emgReg = storage.addEmergencyVacation('고열 및 컨디션 난조', emgDay);
assert(emgReg.success === true && emgReg.days === 1 && emgReg.date === '2026-12-08', '당일 긴급휴가 1일 등록 성공');
assert(storage.isVacationDate('2026-12-08') === true, '오늘(2026-12-08)이 휴가일로 즉시 반영됨');
assert(storage.getMonthlyVacationQuota('2026-12').used === 1, '당일 긴급휴가 사용 후 12월 총 쿼터 1일 차감');
assert(storage.getMonthlyEmergencyVacationCount('2026-12') === 1, '12월 당일 긴급휴가 사용 횟수 1회 기록');

// 같은 달 두 번째 당일 긴급휴가 사용 허용 (월 2회 한도)
const emgDay2 = new Date('2026-12-10T10:00:00');
const emgCheck2 = storage.canRegisterEmergencyVacation(emgDay2);
assert(emgCheck2.allowed === true, '같은 달 두 번째 당일 긴급휴가 사용 허용 (월 2회 한도)');
const emgReg2 = storage.addEmergencyVacation('급체', emgDay2);
assert(emgReg2.success === true && storage.getMonthlyEmergencyVacationCount('2026-12') === 2, '두 번째 당일 긴급휴가 등록 성공 (2회 소진)');

// 같은 달 세 번째 당일 긴급휴가 사용 시도 차단 (월 2회 한도 초과)
const emgCheck3 = storage.canRegisterEmergencyVacation(new Date('2026-12-12T10:00:00'));
assert(emgCheck3.allowed === false, '같은 달 세 번째 당일 긴급휴가 사용은 차단됨 (월 2회 한도)');

// JSON 백업 isEmergency 필드 보존 확인
const exportedAfterEmg = JSON.parse(storage.getAllData().vacations);
const emgVacObj = exportedAfterEmg.find(v => v.startDate === '2026-12-08');
assert(emgVacObj && emgVacObj.isEmergency === true, 'JSON 백업: isEmergency: true 정상 저장');

// 취소(원복) 시 쿼터 및 긴급휴가 횟수 복원 확인
storage.revertVacation(emgVacObj.id);
assert(storage.getMonthlyVacationQuota('2026-12').used === 1, '당일 긴급휴가 1건 취소 시 월 쿼터 복원 (2 -> 1)');
assert(storage.getMonthlyEmergencyVacationCount('2026-12') === 1, '당일 긴급휴가 1건 취소 시 월 긴급휴가 횟수 복원 (2 -> 1)');

// -------------------------------------------------------------
// Test 6: 무차감 1일 휴가 & 과목/회차 분산 스마트 재배치 검증
// -------------------------------------------------------------
console.log('\n--- 6. 무차감 1일 휴가 & 과목/회차 분산 재배치 테스트 ---');

localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify([]));
const todayStrReal = storage._dateToStr(new Date());
const noQuotaRes = storage.addNoQuotaVacation('컨디션 회복', new Date());
assert(noQuotaRes.success === true && noQuotaRes.days === 1, '무차감 1일 휴가 등록 성공');
assert(storage.isVacationDate(todayStrReal) === true, '오늘 날짜가 휴가로 반영됨');
assert(storage.getMonthlyVacationQuota(todayStrReal.substring(0, 7)).used === 0, '무차감 휴가는 월간 휴가 쿼터를 차감하지 않음');
assert(storage.getMonthlyEmergencyVacationCount(todayStrReal.substring(0, 7)) === 0, '무차감 휴가는 긴급휴가 횟수를 차감하지 않음');

// 과목/회차 분산 테스트: 행소 30일차 3개 + 셈회 4,7,14일 + 세법학 4일
localStorage.setItem(STORAGE_KEYS.VACATIONS, JSON.stringify([]));
const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 1);
const yStr = storage._dateToStr(yesterday);

localStorage.setItem(STORAGE_KEYS.LECTURES, JSON.stringify([
  { id: 'l_hs1', subject: '행소', title: '1-2', dateAdded: '2026-10-20', reviews: [{ id: 'r1', dayOffset: 30, targetDate: yStr, isCompleted: false }] },
  { id: 'l_hs2', subject: '행소', title: '3-4', dateAdded: '2026-10-21', reviews: [{ id: 'r2', dayOffset: 30, targetDate: yStr, isCompleted: false }] },
  { id: 'l_hs3', subject: '행소', title: '5-6', dateAdded: '2026-10-22', reviews: [{ id: 'r3', dayOffset: 30, targetDate: yStr, isCompleted: false }] },
  { id: 'l_sh1', subject: '셈회', title: '10-12', dateAdded: '2026-12-03', reviews: [{ id: 'r4', dayOffset: 4, targetDate: yStr, isCompleted: false }] },
  { id: 'l_sh2', subject: '셈회', title: '13-15', dateAdded: '2026-11-30', reviews: [{ id: 'r5', dayOffset: 7, targetDate: yStr, isCompleted: false }] },
  { id: 'l_sh3', subject: '셈회', title: '16-18', dateAdded: '2026-11-24', reviews: [{ id: 'r6', dayOffset: 14, targetDate: yStr, isCompleted: false }] },
  { id: 'l_sb1', subject: '세법학', title: '1-2', dateAdded: '2026-12-03', reviews: [{ id: 'r7', dayOffset: 4, targetDate: yStr, isCompleted: false }] }
]));

storage.smartEbbinghausRedistribute(5);
const afterLecs = storage.getLectures();
const todayItems = [];
afterLecs.forEach(l => l.reviews.forEach(r => {
  if (r.targetDate === todayStrReal) todayItems.push({ subject: l.subject, dayOffset: r.dayOffset });
}));
const haengso30OnToday = todayItems.filter(x => x.subject === '행소' && x.dayOffset === 30).length;
assert(todayItems.length === 5, '5개/일 재배치 시 첫날에 정확히 5개 배정됨');
assert(haengso30OnToday === 1, '같은 과목(행소) 30일차가 하루에 1개만 배정되어 몰림 방지됨');
assert(todayItems.some(x => x.subject === '셈회' && x.dayOffset === 4), '셈회 4일차가 첫날에 포함됨');
assert(todayItems.some(x => x.subject === '세법학' && x.dayOffset === 4), '세법학 4일차가 첫날에 포함됨');

console.log(`\n========================================`);
console.log(`테스트 결과: ${passed} 통과, ${failed} 실패`);
console.log(`========================================`);

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 모든 기능 검증 100% 통과!');
}

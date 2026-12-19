import test from 'node:test';
import assert from 'node:assert/strict';
import {storage} from '../src/utils/storage.js';
import {
  availablePatternCatalog, baseMs, changeFinanceTimer, financeResumeTarget, isPatternReviewLecture, newPattern,
  newRound, readFinance, registeredPatternNumbers, startFinanceFocus, updateFinance, writeFocusState
} from '../src/utils/financeReview.mjs';
import {costCatalog} from '../src/utils/costCatalog.mjs';
import {catalog as financeCatalog} from '../src/utils/financeCatalog.mjs';

const mem = new Map();
globalThis.localStorage = {getItem:key => mem.get(key) ?? null, setItem:(key,value) => mem.set(key,String(value)), removeItem:key => mem.delete(key)};
globalThis.window = {dispatchEvent() {}};
const date = '2026-12-19';
const at = Date.parse(date+'T12:00:00Z');

test('new cost schedules use identical dates, eligibility and independent IDs; the catalog has all 35 patterns', () => {
  mem.clear();
  storage.enableScoring();
  storage.addSubject('원가');
  const cost = storage.addLecture('원가','1-2',date);
  const finance = storage.addLecture('재무','1-2',date);
  assert.ok(isPatternReviewLecture(cost));
  assert.equal(cost.scoringEnabled,false);
  assert.deepEqual(cost.reviews.map(row => row.targetDate),finance.reviews.map(row => row.targetDate));
  assert.deepEqual(cost.reviews.map(row=>row.dayOffset),[1,4,7,14,30]);
  assert.notEqual(cost.id,finance.id);
  assert.equal(Object.keys(costCatalog).length,14);
  assert.deepEqual(Object.values(costCatalog).flatMap(Object.keys),Array.from({length:35},(_,i)=>String(i+1).padStart(2,'0')));
  assert.equal(costCatalog['CVP분석']['07'],'법인세를 고려한 CVP분석 (CTA)');
});

test('cost marks, completion, time, resume targets and JSON restoration stay separate from finance', () => {
  mem.clear();
  const cost = storage.addLecture('원가','1-2',date);
  const finance = storage.addLecture('재무','1-2',date);
  const review = cost.reviews[2];
  const financeReview = finance.reviews[2];
  const p = newPattern('원가회계의 기초','01',costCatalog['원가회계의 기초']['01'],3);
  const f = newPattern('재고자산','01','기말 재고자산에 포함될 항목');
  updateFinance(cost,record=>{
    record.patterns.push(p);
    record.rounds[review.id] = {...newRound(7),marks:{[p.id]:['○','△','—']},binder:true};
    return record;
  });
  updateFinance(finance,record=>{
    record.patterns.push(f);
    record.rounds[financeReview.id] = {...newRound(7),marks:{[f.id]:['○','○']}};
    return record;
  });
  const {state} = startFinanceFocus(cost,review,1800000,at);
  assert.equal(state.currentSubject,'원가');
  assert.equal(financeResumeTarget([cost,finance],null,at+1000,'원가').active,true);
  assert.equal(financeResumeTarget([cost,finance],null,at+1000,'재무'),null);
  changeFinanceTimer(cost,review,'finish',at+600000);
  writeFocusState({isRunning:false},at+600000);
  assert.equal(financeResumeTarget([cost,finance],null,at+600000,'원가').left,baseMs(7)-600000);
  const saved = storage.getAllData();
  mem.clear();
  assert.ok(storage.importData(saved,{replace:true}));
  const costRecord = readFinance().find(row=>row.id===cost.id);
  const financeRecord = readFinance().find(row=>row.id===finance.id);
  assert.equal(costRecord.subject,'원가');
  assert.deepEqual(costRecord.rounds[review.id].marks[p.id],['○','△','—']);
  assert.equal(costRecord.rounds[review.id].binder,true);
  assert.equal(costRecord.rounds[review.id].timer.spent,600000);
  assert.equal(financeRecord.rounds[financeReview.id].timer.spent,0);
  assert.equal(storage.updateLecture(cost.id,{subject:'재무'}),null);
  updateFinance(cost,record=>{
    record.rounds[review.id].completedAt = new Date(at+600000).toISOString();
    return record;
  });
  assert.ok(storage.getLectures().find(row=>row.id===cost.id).reviews[2].isCompleted);
  assert.equal(storage.getLectures().find(row=>row.id===finance.id).reviews[2].isCompleted,false);
  assert.equal(financeResumeTarget(storage.getLectures(),{lectureId:cost.id,reviewId:review.id},at+600000,'원가'),null);
  assert.ok(storage.getLectures().find(row=>row.id===cost.id).reviewMode==='pattern');
});

test('ordinary cost schedules in historical backups keep their original dates and scoring', () => {
  mem.clear();
  storage.enableScoring();
  storage.addSubject('기존 과목');
  const lecture = storage.addLecture('기존 과목','과거 원가 일정',date);
  const backup = storage.getAllData();
  backup.lectures = [{...lecture,subject:'원가'}];
  backup.subjects = ['원가'];
  backup.subjectRegistrations = [{name:'원가',registeredAt:new Date().toISOString()}];
  mem.clear();
  assert.ok(storage.importData(backup,{replace:true}));
  const restored = storage.getLectures()[0];
  assert.equal(isPatternReviewLecture(restored),false);
  assert.deepEqual(restored.reviews.map(row=>row.targetDate),lecture.reviews.map(row=>row.targetDate));
  const added = storage.addLecture('원가','새 원가 일정',date);
  assert.ok(isPatternReviewLecture(added));
  assert.notEqual(added.reviews[1].targetDate,restored.reviews[1].targetDate);
});

test('pattern choices hide registrations across schedules by subject and hide only exhausted chapters', () => {
  mem.clear();
  const finance = storage.addLecture('재무','first',date);
  const nextFinance = storage.addLecture('재무','second',date);
  const cost = storage.addLecture('원가','cost',date);
  const available = (subject,catalog) => availablePatternCatalog(catalog,
    registeredPatternNumbers(storage.getLectures(),readFinance(),subject));
  assert.deepEqual(available('재무',financeCatalog),financeCatalog);
  assert.deepEqual(available('원가',costCatalog),costCatalog);
  updateFinance(finance,record=>{
    delete record.subject; // Existing backup without subject or normalized chapter names.
    record.patterns.push(newPattern('Ch.01 재고자산','1','기말 재고자산에 포함될 항목'),
      newPattern('재고자산','02','저가법'));
    return record;
  });
  assert.deepEqual(Object.keys(available('재무',financeCatalog)['재고자산']),['03']);
  assert.deepEqual(available('원가',costCatalog),costCatalog);

  updateFinance(nextFinance,record=>{
    record.patterns.push(newPattern('재고자산','03','소매재고법 (심화)'));
    return record;
  });
  assert.equal(available('재무',financeCatalog)['재고자산'],undefined);
  assert.equal(Object.keys(available('재무',financeCatalog))[0],'유형자산');
  updateFinance(cost,record=>{
    record.patterns.push(newPattern('원가회계의 기초','01','제조원가의 흐름'));
    return record;
  });
  assert.deepEqual(Object.keys(available('원가',costCatalog)['원가회계의 기초']),['02']);
  updateFinance(cost,record=>{
    record.patterns.push(newPattern('원가회계의 기초','02','보조부문원가의 배분'));
    return record;
  });
  assert.equal(available('원가',costCatalog)['원가회계의 기초'],undefined);

  const before = storage.getAllData();
  mem.clear();
  assert.ok(storage.importData(before,{replace:true}));
  assert.equal(available('재무',financeCatalog)['재고자산'],undefined);
  assert.equal(available('원가',costCatalog)['원가회계의 기초'],undefined);
  assert.deepEqual(readFinance(),before.financeReviews);

  updateFinance(finance,record=>{
    record.patterns[1].archived = true;
    return record;
  });
  assert.deepEqual(Object.keys(available('재무',financeCatalog)['재고자산']),['02']);
  assert.equal(available('원가',costCatalog)['원가회계의 기초'],undefined);
  storage.deleteLecture(nextFinance.id);
  assert.deepEqual(Object.keys(available('재무',financeCatalog)['재고자산']),['02','03']);
});

test('when every pattern is registered the catalog has no selectable chapters', () => {
  const registered = new Set(Object.values(costCatalog).flatMap(Object.keys).map(Number));
  assert.deepEqual(availablePatternCatalog(costCatalog,registered),{});
});

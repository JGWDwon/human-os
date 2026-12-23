import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {storage} from '../src/utils/storage.js';
import {
  actualFocus, advanceTimer, baseMs, changeFinanceTimer, eligibility, FINANCE_KEY, MARKS, newPattern,
  marksForPattern, patternMarked, patternQuestionCount, setPatternQuestionCount, validFinanceBackup,
  newRound, newTimer, objectiveChecklist, objectiveStatus, readFinance, remaining, saveObjectiveStatuses, setObjectiveCheck, setObjectiveStatus, setTimerAction, startFinanceFocus, updateFinance, writeFocusState, readFocus,
} from '../src/utils/financeReview.mjs';

const mem = new Map();
globalThis.localStorage={getItem:key=>mem.get(key) ?? null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
globalThis.window={dispatchEvent(){}};
const focus = endTime => ({isRunning:true,endTime});
const at = '2026-12-15';
function fixture() {
  mem.clear();
  storage.addSubject('재무');
  const lecture=storage.addLecture('재무','재무 2-3',at);
  const a=newPattern('Ch.02','09','재평가모형');
  const b=newPattern('Ch.06','25','전환사채');
  updateFinance(lecture,r=>{r.patterns.push(a,b);return r;});
  return {lecture,a,b};
}

test('finance uses guidance calendar offsets and no subject scoring',()=>{
  mem.clear();
  storage.enableScoring();
  storage.addSubject('재무'); storage.addSubject('테스트');
  const finance=storage.addLecture('재무','재무 2-3',at);
  const ordinary=storage.addLecture('테스트','기존 과목 예시',at);
  assert.deepEqual(finance.reviews.map(r=>r.targetDate),['2026-12-15','2026-12-18','2026-12-21','2026-12-28','2027-01-13']);
  assert.equal(ordinary.reviews[1].targetDate,'2026-12-19');
  assert.equal(finance.scoringEnabled,false); assert.equal(ordinary.scoringEnabled,true);
  assert.notEqual(storage.addLecture('재무','재무 3-1',at).id,finance.id);
});

test('finance objective progress carries only recorded choices forward and past corrections preserve later saved rounds',()=>{
  const {lecture,a,b}=fixture();
  const [d1,d4,d7,d14,d30]=lecture.reviews;
  const record=readFinance()[0];
  const pattern=record.patterns[0];
  for (const review of lecture.reviews) record.rounds[review.id]=newRound(review.dayOffset,'재무');
  const get=review=>objectiveStatus(record,record.rounds[review.id],pattern).value;
  assert.deepEqual(lecture.reviews.map(get),Array(5).fill('미진입'));
  assert.equal(setObjectiveStatus(record,record.rounds[d1.id],pattern,'홀수 완료'),false);
  assert.equal(setObjectiveStatus(record,record.rounds[d4.id],pattern,'홀수 완료'),true);
  assert.deepEqual(lecture.reviews.map(get),['미진입','홀수 완료','홀수 완료','홀수 완료','홀수 완료']);
  assert.equal(record.rounds[d7.id].objectiveProgress,undefined);
  assert.equal(setObjectiveStatus(record,record.rounds[d7.id],pattern,'짝수 완료'),true);
  saveObjectiveStatuses(record,record.rounds[d14.id]);
  assert.deepEqual(lecture.reviews.map(get),['미진입','홀수 완료','짝수 완료','짝수 완료','짝수 완료']);
  assert.equal(objectiveStatus(record,record.rounds[d7.id],b).value,'미진입');
  setObjectiveStatus(record,record.rounds[d4.id],pattern,'미진입');
  assert.deepEqual(lecture.reviews.map(get),['미진입','미진입','짝수 완료','짝수 완료','짝수 완료']);
  setObjectiveStatus(record,record.rounds[d30.id],pattern,'홀수 완료');
  assert.equal(get(d14),'짝수 완료');
  assert.equal(get(d30),'홀수 완료');
  updateFinance(lecture,()=>record);
  const saved=storage.getAllData();
  assert.equal(saved.version,'1.5');
  mem.clear();
  assert.ok(storage.importData(JSON.parse(JSON.stringify(saved)),{replace:true}));
  const restored=readFinance()[0];
  assert.deepEqual(restored.rounds,record.rounds);
  assert.deepEqual(restored.patterns,record.patterns);
});

test('legacy objective progress remains distinguishable and the original fields are not overwritten',()=>{
  const {lecture,a,b}=fixture();
  const [d1,d4,d7]=lecture.reviews;
  updateFinance(lecture,record=>{
    record.patterns[0].objective='진행 중';
    record.patterns[0].objectivePassed=true;
    record.patterns[1].objective='완료';
    record.patterns[1].corrections=true;
    record.progress.objective='진행 중';
    record.rounds[d4.id]={...newRound(4),marks:{[a.id]:['○','△'],[b.id]:['○','○']}};
    return record;
  });
  const backup=storage.getAllData();
  mem.clear();
  assert.ok(storage.importData(backup,{replace:true}));
  let [record]=readFinance();
  const [partial,complete]=record.patterns;
  assert.deepEqual(objectiveStatus(record,newRound(1),partial),{value:'미진입',source:'day1'});
  assert.deepEqual(objectiveStatus(record,record.rounds[d4.id],partial),{value:'',source:'legacy'});
  assert.deepEqual(objectiveStatus(record,record.rounds[d4.id],complete),{value:'짝수 완료',source:'legacy'});
  saveObjectiveStatuses(record,record.rounds[d4.id]);
  assert.equal(record.rounds[d4.id].objectiveProgress[partial.id],undefined);
  assert.equal(objectiveStatus(record,newRound(7),partial).value,'');
  setObjectiveStatus(record,record.rounds[d4.id],partial,'홀수 완료');
  assert.equal(objectiveStatus(record,newRound(7),partial).value,'홀수 완료');
  assert.equal(partial.objective,'진행 중');
  assert.equal(complete.objective,'완료');
  assert.equal(record.progress.objective,'진행 중');
  assert.deepEqual(record.rounds[d4.id].marks,backup.financeReviews[0].rounds[d4.id].marks);
  assert.equal(validFinanceBackup([record]),true);
  record.rounds[d4.id].objectiveProgress[partial.id]='진행 중';
  assert.equal(validFinanceBackup([record]),false);
});

test('Day 4 even and Day 7 odd checkboxes are independent and retain earlier progress and backup compatibility',()=>{
  const {lecture}=fixture();
  const [d1,d4,d7,d14,d30]=lecture.reviews;
  const record=readFinance()[0];
  const [pattern,legacy]=record.patterns;
  legacy.objective='완료';
  for (const review of lecture.reviews) record.rounds[review.id]=newRound(review.dayOffset,'재무');
  const status=(review,p=pattern)=>objectiveChecklist(record,record.rounds[review.id],p);
  assert.deepEqual(status(d4),{even:false,odd:false});
  assert.equal(setObjectiveCheck(record.rounds[d1.id],pattern,true),false);
  setObjectiveCheck(record.rounds[d4.id],pattern,true);
  assert.deepEqual(status(d4),{even:true,odd:false});
  assert.deepEqual(status(d7),{even:true,odd:false});
  setObjectiveCheck(record.rounds[d7.id],pattern,true);
  assert.deepEqual(status(d14),{even:true,odd:true});
  setObjectiveCheck(record.rounds[d4.id],pattern,false);
  assert.deepEqual(status(d30),{even:false,odd:true});
  assert.equal(setObjectiveCheck(record.rounds[d14.id],pattern,true),false);
  assert.deepEqual(status(d7,legacy),{even:true,odd:true});
  assert.equal(legacy.objective,'완료');
  record.rounds[d4.id].objectiveProgress={[pattern.id]:'홀수 완료'};
  assert.deepEqual(status(d7),{even:false,odd:true});
  updateFinance(lecture,()=>record);
  const backup=storage.getAllData();
  mem.clear();
  assert.ok(storage.importData(JSON.parse(JSON.stringify(backup)),{replace:true}));
  const restored=readFinance()[0];
  assert.deepEqual(restored.rounds[d4.id].objectiveChecks,{[pattern.id]:false});
  assert.deepEqual(restored.rounds[d7.id].objectiveChecks,{[pattern.id]:true});
  assert.deepEqual(restored.rounds[d4.id].objectiveProgress,{[pattern.id]:'홀수 완료'});
});

test('D1 and D4 remain intact during D7 hold, recovery and soft deletion',()=>{
  const {lecture,a,b}=fixture();
  const [d1,d4,d7]=lecture.reviews;
  updateFinance(lecture,item=>{
    for(const review of [d1,d4,d7]){
      const r=item.rounds[review.id]=newRound(review.dayOffset);
      r.marks[a.id]=review===d7?['△','○']:['○','○']; r.marks[b.id]=['○','○'];
      if(review!==d7)r.completedAt='2026-12-20T01:00:00Z';
    }
    return item;
  });
  updateFinance(lecture,item=>{
    Object.assign(item.patterns[0],{held:true,objective:'진행 중',objectivePassed:true});
    return item;
  });
  let [item]=readFinance();
  assert.equal(eligibility(item,item.rounds[d7.id],item.patterns[0]).objective,false);
  assert.equal(eligibility(item,item.rounds[d7.id],item.patterns[1]).objective,true);
  updateFinance(lecture,item=>{item.patterns[0].held=false;return item;});
  [item]=readFinance();
  assert.equal(eligibility(item,item.rounds[d7.id],item.patterns[0]).objective,true);
  assert.equal(item.patterns[0].objective,'진행 중');
  updateFinance(lecture,item=>{item.patterns[0].archived=true;return item;});
  [item]=readFinance();
  assert.deepEqual(item.rounds[d4.id].marks[a.id],['○','○']);
  assert.deepEqual(item.rounds[d7.id].marks[a.id],['△','○']);
  assert.equal(storage.getLectures()[0].reviews[1].isCompleted,true);
  assert.equal(storage.getLectures().find(x=>x.id===lecture.id).reviews[1].id,d4.id);
});

test('2차 first entry requires current and previous consecutive ○, objective done and corrections',()=>{
  const {lecture,a}=fixture();
  const [, ,d7,d14,d30]=lecture.reviews;
  const previous=newRound(7);
  previous.completedAt='2026-12-21T00:00:00Z';
  const current=newRound(14);
  current.marks[a.id]=['○','○'];
  const record={rounds:{[d7.id]:previous}};
  const pattern={...a,objective:'완료',corrections:true};
  previous.marks[a.id]=['○','△'];
  assert.equal(eligibility(record,current,pattern).advanced,false);
  previous.marks[a.id]=['○','○'];
  assert.equal(eligibility(record,current,{...pattern,corrections:false}).advanced,false);
  assert.equal(eligibility(record,current,pattern).advanced,true);
  const later=newRound(d30.dayOffset); later.marks[a.id]=['○','○'];
  assert.equal(eligibility(record,later,pattern).advanced,false);
});

test('Day 7 two 30-minute linked sessions use identical epochs and never charge rest or Day 14',()=>{
  const {lecture}=fixture();
  const [, ,d7,d14]=lecture.reviews;
  const start=1000, half=30*60000;
  const timer=()=>readFinance()[0].rounds[d7.id].timer;
  const first=startFinanceFocus(lecture,d7,half,start).state;
  assert.equal(timer().since,first.financeSession.startedAt);
  assert.equal(timer().until,first.endTime);
  assert.equal(timer().left,0);
  assert.equal(timer().targetMs,0);
  assert.deepEqual(readFocus(),first);
  assert.equal(actualFocus(timer(),start+4000),4000);
  assert.ok(startFinanceFocus(lecture,d14,half,start+1).error);
  writeFocusState({isRunning:false},start+half);
  assert.equal(timer().status,'manual'); assert.equal(timer().left,0);
  assert.equal(timer().spent,half);
  assert.equal(readFinance()[0].rounds[d14.id],undefined);
  writeFocusState(focus(start+half+100000),start+half+5000);
  assert.equal(timer().left,0);
  writeFocusState({isRunning:false},start+half+10000);
  const second=startFinanceFocus(lecture,d7,half,start+half+10000).state;
  assert.equal(second.endTime-second.financeSession.startedAt,half);
  assert.equal(second.endTime,timer().until);
  writeFocusState({isRunning:false},second.endTime+10000);
  assert.equal(timer().status,'manual'); assert.equal(timer().left,0); assert.equal(timer().spent,2*half);
  const third=startFinanceFocus(lecture,d7,half,second.endTime+11000).state;
  assert.equal(third.financeSession.cycle,second.financeSession.cycle);
  writeFocusState({isRunning:false},third.financeSession.startedAt+600000);
  assert.equal(timer().spent,2*half+600000);
  assert.equal(timer().left,0);
});

test('the untimed finance round keeps focus beyond the former target, can resume and reset',()=>{
  const {lecture}=fixture();
  const review=lecture.reviews[4];
  const start=1000;
  updateFinance(lecture,record=>{
    record.rounds[review.id]=newRound(30);
    record.rounds[review.id].timer.spent=baseMs(30)-500;
    record.rounds[review.id].timer.left=500;
    return record;
  });
  const {state}=startFinanceFocus(lecture,review,30*60000,start);
  assert.equal(state.endTime,start+30*60000);
  assert.equal(readFinance()[0].rounds[review.id].timer.until,state.endTime);
  assert.equal(actualFocus(readFinance()[0].rounds[review.id].timer,start+750),baseMs(30)+250);
  changeFinanceTimer(lecture,review,'finish',start+750);
  writeFocusState({isRunning:false},start+750);
  let timer=readFinance()[0].rounds[review.id].timer;
  assert.equal(timer.status,'finished'); assert.equal(timer.spent,baseMs(30)+250);
  assert.equal(timer.left,0);
  assert.equal(advanceTimer(timer,focus(5000),3000),timer);
  assert.ok(startFinanceFocus(lecture,review,1000,3001).state)
  writeFocusState({isRunning:false},3001);
  changeFinanceTimer(lecture,review,'reset',3001);
  timer=readFinance()[0].rounds[review.id].timer;
  assert.equal(timer.left,0); assert.equal(timer.targetMs,0); assert.equal(timer.spent,0);
});

test('existing unfinished Day 4 rounds remove targets without losing focus and completed history stays intact',()=>{
  const {lecture}=fixture();
  const [d1,d4]=lecture.reviews;
  const minute=60000;
  updateFinance(lecture,record=>{
    record.rounds[d1.id]={...newRound(1),completedAt:'2026-12-20T00:00:00Z',timer:{status:'finished',left:20*minute,spent:70*minute,since:null,until:null}};
    record.rounds[d4.id]={...newRound(4),timer:{status:'expired',left:0,spent:90*minute,since:null,until:null,cycle:'old-cycle'}};
    return record;
  });
  const {rounds}=readFinance()[0];
  assert.equal(baseMs(1),60*minute);
  assert.equal(baseMs(4),120*minute);
  assert.equal(rounds[d1.id].timer.spent,70*minute);
  assert.equal(rounds[d1.id].timer.left,20*minute);
  assert.equal(rounds[d4.id].timer.spent,90*minute);
  assert.equal(rounds[d4.id].timer.left,0);
  assert.equal(rounds[d4.id].timer.targetMs,0);
  assert.equal(rounds[d4.id].timer.status,'manual');
  assert.equal(startFinanceFocus(lecture,d4,30*minute,1000).state.financeSession.cycle,'old-cycle');
});

test('older armed backups stop without attaching themselves to another focus',()=>{
  const idle={...newTimer(7),status:'armed'};
  const stopped=advanceTimer(idle,focus(5000),1000);
  assert.equal(stopped.left,baseMs(7)); assert.equal(stopped.status,'manual');
  assert.equal(advanceTimer(stopped,focus(6000),2000),stopped);
});

test('reload keeps the timer and JSON carries progress, history, focus time and legacy fields',()=>{
  const {lecture,a}=fixture();
  const review=lecture.reviews[0];
  const now=Date.now();
  storage.addCustomPomodoroWithMinutes(at,'10:30',30,'10:00','재무','review');
  startFinanceFocus(lecture,review,60000,now-2000);
  assert.equal(actualFocus(readFinance()[0].rounds[review.id].timer, now),2000);
  changeFinanceTimer(lecture,review,'pause',now);
  updateFinance(lecture,r=>{
    const round=r.rounds[review.id];
    round.marks[a.id]=[MARKS[0],MARKS[3]];
    round.completedAt='2026-12-15T02:00:00Z';
    round.binder=true;
    return r;
  });
  const backup=storage.getAllData();
  const serialized=JSON.stringify(backup);
  const legacy={...backup}; delete legacy.financeReviews;
  assert.equal(JSON.parse(backup.lectures)[0].reviews[0].isCompleted,true);
  assert.equal(JSON.parse(backup.pomodoro)[at].totalMinutes,30);
  const before=mem.get(FINANCE_KEY);
  assert.equal(storage.importData({...legacy,financeReviews:[{id:'incomplete'}]}),false);
  assert.equal(mem.get(FINANCE_KEY),before);
  assert.equal(storage.importData(legacy),true);
  assert.equal(mem.get(FINANCE_KEY),before);
  mem.clear();
  assert.equal(storage.importData(JSON.parse(serialized)),true);
  const restored=readFinance()[0].rounds[review.id];
  assert.equal(restored.timer.spent,2000);
  assert.deepEqual(restored.marks[a.id],['○','—']);
  assert.equal(restored.binder,true);
  if(process.env.FINANCE_FIXTURE_PATH) writeFileSync(process.env.FINANCE_FIXTURE_PATH,serialized);
});
test('a failed shared start leaves both timers and saved finance marks intact',()=>{
  const {lecture,a}=fixture();
  const review=lecture.reviews[2];
  updateFinance(lecture,r=>{
    const round = r.rounds[review.id] = newRound(7);
    round.marks[a.id]=['△','○'];
    return r;
  });
  const previous=mem.get(FINANCE_KEY);
  const writes=localStorage.setItem;
  localStorage.setItem=(key,value)=>{
    if(key==='human_os_timer_state_v1') throw Error('Simulated storage error');
    writes(key,value);
  };
  try {
    assert.throws(()=>startFinanceFocus(lecture,review,1800000,1000), /Simulated storage error/);
    assert.equal(readFocus(),null);
    assert.equal(mem.get(FINANCE_KEY),previous);
  } finally {
    localStorage.setItem=writes;
  }
});

function logFocus(lecture,review,start,elapsedMs) {
  const {state} = startFinanceFocus(lecture,review,1800000,start);
  changeFinanceTimer(lecture,review,'pause',start+elapsedMs);
  writeFocusState({isRunning:false},start+elapsedMs);
  const link = {...state.financeSession,elapsedMs};
  const mins=Math.floor(elapsedMs/60000);
  storage.logStudySession(at,'focus','10:00','10:15',mins,'재무','review','completed',false,{financeSessionId:link.sessionId});
  storage.addCustomPomodoroWithMinutes(at,'10:15',mins,'10:00','재무','review','completed',link);
  return link;
}
test('deleting one linked entry after JSON restore returns precise time only to its round',()=>{
  const {lecture}=fixture();
  const [,,d7,d14]=lecture.reviews;
  const first=logFocus(lecture,d7,1000,901234);
  logFocus(lecture,d7,1000000,900000);
  logFocus(lecture,d14,2000000,900000);
  const json=JSON.stringify(storage.getAllData());
  mem.clear();
  assert.ok(storage.importData(JSON.parse(json)));
  const index=storage.getPomodoroByDate(at).timestamps.findIndex(t=>t.financeSession.sessionId===first.sessionId);
  storage.deletePomodoroTimestamp(at,index);
  const {rounds}=readFinance()[0];
  assert.equal(rounds[d7.id].timer.spent,900000);
  assert.equal(rounds[d7.id].timer.left,0);
  assert.equal(rounds[d14.id].timer.spent,900000);
  assert.equal(storage.getDailySessions(at).length,2);
  assert.equal(storage.getPomodoroByDate(at).totalMinutes,30);
});
test('reset can keep old sessions and deleting those cannot affect new sessions',()=>{
  const {lecture}=fixture();
  const review=lecture.reviews[2];
  logFocus(lecture,review,1000,900000);
  changeFinanceTimer(lecture,review,'reset',1000000);
  const timer=()=>readFinance()[0].rounds[review.id].timer;
  assert.equal(timer().spent,0);
  logFocus(lecture,review,1100000,900000);
  storage.deletePomodoroTimestamp(at,0);
  assert.equal(timer().spent,900000);
  assert.equal(timer().left,0);
});
test('combined reset leaves manual entries, marks and other rounds alone',()=>{
  const {lecture,a}=fixture();
  const [,,d7,d14]=lecture.reviews;
  storage.addCustomPomodoro(at,'09:00',15,'08:45','재무');
  const link=logFocus(lecture,d7,1000,900000);
  logFocus(lecture,d14,1000000,900000);
  logFocus(lecture,d7,2000000,900000);
  updateFinance(lecture,r=>{r.rounds[d7.id].marks[a.id]=['○','△'];return r;});
  changeFinanceTimer(lecture,d7,'reset',3000000);
  storage.deleteFinanceCycle(lecture.id,d7.id,link.cycle);
  const {rounds}=readFinance()[0];
  assert.deepEqual(rounds[d7.id].timer,newTimer(7,'재무'));
  assert.deepEqual(rounds[d7.id].marks[a.id],['○','△']);
  assert.equal(rounds[d14.id].timer.spent,900000);
  assert.equal(storage.getPomodoroByDate(at).totalMinutes,30);
  assert.equal(storage.getDailySessions(at).length,1);
});

test('official release context survives JSON restore and PC snapshot encoding', async () => {
  const {encodeSnapshot, decodeSnapshot} = await import('../src/utils/relayCodec.mjs');
  fixture();
  const backup = storage.getAllData();
  const context = backup.analysisContext;
  assert.equal(context.officialReleaseDate, '2026-12-14');
  assert.equal(context.timeZone, 'Asia/Seoul');
  assert.match(context.note, /정식 운영 배포일/);
  assert.match(context.note, /0분으로 계산/);
  assert.equal(backup.version, '1.5');
  assert.equal(context.appUsage.schemaVersion,1);
  assert.ok(context.appUsage.features.some(feature=>feature.id==='finance'));

  const {meta,parts} = await encodeSnapshot(backup);
  const decoded = await decodeSnapshot(meta, parts);
  const payload = JSON.parse(Buffer.from(decoded.b64,'base64').toString('utf8'));
  assert.deepEqual(payload, backup);

  const {analysisContext: _context, ...legacy} = backup;
  mem.clear();
  assert.ok(storage.importData(legacy));
  assert.deepEqual(storage.getAllData().analysisContext, context);
  mem.clear();
  assert.ok(storage.importData(payload));
  assert.deepEqual(storage.getAllData().analysisContext, context);
  if (process.env.RELEASE_CONTEXT_FIXTURE_PATH)
    writeFileSync(process.env.RELEASE_CONTEXT_FIXTURE_PATH, JSON.stringify(payload));
});

test('a third example is required in new rounds without rewriting completed two-question history',()=>{
  const {lecture,a}=fixture();
  const [d1,d4,d7,d14]=lecture.reviews;
  updateFinance(lecture,item=>{
    delete item.patterns[0].questionCount; // older JSON
    item.rounds[d1.id]={...newRound(1),completedAt:'2026-12-15T09:00:00Z',marks:{[a.id]:['○','△']}};
    item.rounds[d4.id]={...newRound(4),marks:{[a.id]:['○','○']}};
    return item;
  });
  let record=readFinance()[0], pattern=record.patterns[0];
  assert.equal(patternQuestionCount(pattern),2);
  assert.equal(patternMarked(record.rounds[d4.id],pattern),true);
  assert.equal(setPatternQuestionCount(record,pattern,3),true);
  assert.deepEqual(record.rounds[d1.id].marks[a.id],['○','△']);
  assert.deepEqual(marksForPattern(record.rounds[d4.id],pattern),['○','○',null]);
  assert.equal(patternMarked(record.rounds[d4.id],pattern),false);
  assert.equal(eligibility(record,record.rounds[d4.id],pattern).objective,false);
  record.rounds[d4.id].marks[a.id]=['○','○','△'];
  assert.equal(patternMarked(record.rounds[d4.id],pattern),true);
  assert.equal(eligibility(record,record.rounds[d4.id],pattern).objective,true);
  assert.equal(setPatternQuestionCount(record,pattern,2),false);
  record.rounds[d7.id]={...newRound(7),completedAt:'2026-12-21T09:00:00Z',marks:{[a.id]:['○','○','○']}};
  record.rounds[d14.id]={...newRound(14),marks:{[a.id]:['○','○','○']}};
  Object.assign(pattern,{objective:'완료',corrections:true});
  assert.equal(eligibility(record,record.rounds[d14.id],pattern).advanced,true);
  assert.ok(validFinanceBackup([record]));
  updateFinance(lecture,()=>record);
  const backup=storage.getAllData(); mem.clear();
  assert.ok(storage.importData(backup,{replace:true}));
  assert.deepEqual(readFinance()[0].rounds[d1.id].marks[a.id],['○','△']);
  assert.deepEqual(readFinance()[0].rounds[d14.id].marks[a.id],['○','○','○']);
});

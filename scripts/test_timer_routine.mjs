import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimerRoutine, routinePhasePeriod, routineStartNotice } from '../src/utils/timerRoutine.mjs';

const at = value => getTimerRoutine(Date.parse(value + ':00+09:00'));

test('Seoul midnight starts the first phase and the date controls weekday vs weekend', () => {
  const before = at('2026-12-25T23:59');
  assert.equal(before.phase,undefined);
  assert.equal(before.dayType,'weekday');
  assert.equal(routineStartNotice,'12/26 시작 예정');
  const start = getTimerRoutine(Date.parse('2026-12-25T15:00:00Z'));
  assert.equal(start.date,'2026-12-26');
  assert.equal(start.dayType,'weekend');
  assert.equal(start.phase.goal,'6~7시간');
  assert.equal(routinePhasePeriod(start.phase),'12/26~1/1');
  assert.equal(at('2026-12-28T10:55').dayType,'weekday');
});

test('weekday morning transitions and hospital note agree with the detailed rows', () => {
  const before = at('2026-12-28T11:49');
  assert.deepEqual(before.current,{start:'10:50',end:'11:50',label:'점심 식사·휴식'});
  assert.deepEqual(before.next,{start:'11:50',label:'공부 재개'});
  assert.equal(before.currentRow,'10:50');
  assert.equal(before.hospitalNote,true);
  assert.equal(at('2026-12-28T08:29').hospitalNote,false);
  assert.equal(at('2026-12-28T08:30').hospitalNote,true);
  const studying = at('2026-12-28T11:50');
  assert.deepEqual(studying.current,{start:'11:50',end:'15:00',label:'공부'});
  assert.deepEqual(studying.next,{start:'15:00',label:'휴식'});
  assert.equal(studying.hospitalNote,true);
  assert.equal(at('2026-12-28T12:29').hospitalNote,true);
  assert.equal(at('2026-12-28T12:30').hospitalNote,false);
  const weekend = at('2026-12-27T12:30');
  assert.equal(weekend.current.label,'공부');
  assert.equal(at('2026-12-27T10:55').hospitalNote,false);
});

test('phase boundaries set the exact evening transitions and the same period in the detail rows', () => {
  for (const [date, end, goal] of [
    ['2027-01-01','20:00','6~7시간'], ['2027-01-02','19:30','7~7시간 30분'],
    ['2027-01-09','20:00','7시간 30분~8시간'], ['2027-01-16','20:30','8~8시간 30분'],
  ]) {
    const evening = at(`${date}T19:00`);
    assert.equal(evening.phase.goal,goal);
    assert.equal(evening.next.start,end);
    assert.equal(evening.rows.find(row => row.start === '19:00').end,end);
    assert.equal(at(`${date}T${end}`).current.label,'자유시간 및 취침 준비');
  }
  assert.equal(at('2027-01-01T19:00').current.label,'선택 복습');
  const maintenance = at('2027-01-23T20:15');
  assert.equal(maintenance.current.label,'저녁 공부');
  assert.equal(maintenance.phase.goal,'8~9시간');
  assert.equal(routinePhasePeriod(maintenance.phase),'1/23~계속');
  assert.equal(at('2028-01-23T20:15').phase,maintenance.phase);
});

test('sleep is a single interval across midnight and ends at 05:00', () => {
  assert.equal(at('2026-12-28T21:29').current.label,'자유시간 및 취침 준비');
  for (const value of ['2026-12-28T21:30','2026-12-29T00:00','2026-12-29T04:59']) {
    const routine = at(value);
    assert.deepEqual(routine.current,{start:'21:30',end:'05:00',label:'수면'});
    assert.deepEqual(routine.next,{start:'05:00',label:'기상 및 준비'});
    assert.equal(routine.currentRow,'21:30');
  }
  assert.equal(at('2026-12-29T05:00').current.label,'기상 및 준비');
});

test('breakfast precedes study and lunch follows the morning routine', () => {
  for (const day of ['2026-12-27','2026-12-28']) {
    const breakfast = at(day+'T05:30');
    assert.deepEqual(breakfast.current,{start:'05:30',end:'06:00',label:'아침 식사'});
    assert.equal(at(day+'T06:00').current.label,'공부');
    assert.equal(at(day+'T12:30').current.end,'15:00');
  }
  assert.deepEqual(at('2026-12-28T10:49').next,{start:'10:50',label:'점심 식사·휴식'});
  const weekend = at('2026-12-27T11:50');
  assert.deepEqual(weekend.current,{start:'11:50',end:'12:30',label:'점심 식사·휴식'});
  assert.equal(weekend.rows.find(r=>r.start==='10:50').hospital,'병원');
  assert.equal(weekend.rows.find(r=>r.start==='11:50').hospital,'점심 식사·휴식');
});

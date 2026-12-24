import test from 'node:test';
import assert from 'node:assert/strict';
import {storage, CHRISTMAS_VACATION_DATE, CHRISTMAS_VACATION_ID} from '../src/utils/storage.js';

const vacationKey = 'human_os_vacations_v1';
const lecturesKey = 'human_os_lectures_v1';
const at = date => new Date(date + 'T21:30:00');
const memory = new Map();
globalThis.localStorage = {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: key => memory.delete(key),
};
globalThis.window = {dispatchEvent() {}};

test('today can be used four times, rejects duplicates, and the quota resets next month', () => {
  memory.clear();
  const legacy = {id:'old',startDate:'2026-12-01',endDate:'2026-12-01',countsTowardQuota:false};
  localStorage.setItem(vacationKey, JSON.stringify([legacy]));
  for (const day of ['02','03','04','05']) {
    const now = at('2026-12-' + day);
    assert.ok(storage.useVacationToday(now).success);
    assert.equal(storage.useVacationToday(now).success, false);
  }
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used, 4);
  assert.equal(storage.useVacationToday(at('2026-12-06')).success, false);
  assert.ok(storage.useVacationToday(at('2027-01-01')).success);
  assert.equal(storage.getMonthlyVacationQuota('2027-01').used, 1);
  assert.deepEqual(storage.getVacations().at(-1), legacy);
});

test('today moves only pending reviews scheduled from today, across both subject types', () => {
  memory.clear();
  const reviews = [
    {id:'past',targetDate:'2026-12-15'},
    {id:'today',targetDate:'2026-12-16'},
    {id:'complete',targetDate:'2026-12-16',isCompleted:true},
    {id:'skipped',targetDate:'2026-12-16',isSkipped:true},
    {id:'future',targetDate:'2026-12-21'},
  ];
  localStorage.setItem(lecturesKey, JSON.stringify([
    { id:'regular',subject:'셈회',reviews },
    { id:'finance',subject:'재무',reviews },
  ]));
  assert.equal(storage.useVacationToday(at('2026-12-16')).count, 4);
  for (const lecture of storage.getLectures()) {
    assert.deepEqual(lecture.reviews.map(review => review.targetDate),
      ['2026-12-15','2026-12-17','2026-12-16','2026-12-16','2026-12-22']);
  }
  assert.equal(storage.isVacationDate('2026-12-16'), true);
  assert.equal(storage.isLegacyRestDay('2026-12-16'), false);
  const backup = storage.getAllData();
  memory.clear();
  assert.equal(storage.importData(backup), true);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').remaining, 3);
  assert.equal(storage.isLegacyRestDay('2026-12-16'), false);
  assert.equal(storage.getLectures()[1].reviews[1].targetDate, '2026-12-17');
});

test('cancel after restore returns only recorded moves and refunds one day', () => {
  memory.clear();
  const now = at('2026-12-16');
  localStorage.setItem(vacationKey, JSON.stringify([
    {id:'reserved',startDate:'2026-12-17',endDate:'2026-12-18',countsTowardQuota:true},
  ]));
  const reviews = ['restore','complete','move','remove','skip'].map(id => ({id,targetDate:'2026-12-16'}));
  localStorage.setItem(lecturesKey, JSON.stringify([{id:'one', subject:'셈회', reviews}]));
  assert.equal(storage.useVacationToday(now).count, 5);
  assert.equal(storage.getLectures()[0].reviews[0].targetDate, '2026-12-19');
  const saved = storage.getLectures();
  saved[0].reviews[1].isCompleted = true;
  saved[0].reviews[2].targetDate = '2026-12-25';
  saved[0].reviews[4].isSkipped = true;
  saved[0].reviews.splice(3,1);
  saved[0].reviews.push({id:'new',targetDate:'2026-12-19'});
  localStorage.setItem(lecturesKey, JSON.stringify(saved));
  const backup = storage.getAllData();
  memory.clear();
  assert.equal(storage.importData(backup), true);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used, 3);
  assert.equal(storage.cancelVacationToday(now).count, 1);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used, 2);
  assert.deepEqual(storage.getLectures()[0].reviews.map(rev=>[rev.id,rev.targetDate]),[
    ['restore','2026-12-16'],['complete','2026-12-19'],['move','2026-12-25'],
    ['skip','2026-12-19'],['new','2026-12-19'],
  ]);
  assert.equal(storage.cancelVacationToday(now).success, false);
  assert.ok(storage.useVacationToday(now).success);
});

test('failed vacation schedule write leaves the quota and schedule intact', () => {
  memory.clear();
  localStorage.setItem(lecturesKey, JSON.stringify([
    {id:'one',subject:'셈회',reviews:[{id:'r',targetDate:'2026-12-16'}]},
  ]));
  const now = at('2026-12-16');
  const original = localStorage.setItem;
  const failLectures = (key,value) => {
    if (key === lecturesKey) throw new Error('Simulated write failure');
    original(key,value);
  };
  try {
    localStorage.setItem = failLectures;
    assert.throws(()=>storage.useVacationToday(now), /write failure/);
    assert.equal(storage.isVacationDate('2026-12-16'),false);
    assert.equal(storage.getLectures()[0].reviews[0].targetDate,'2026-12-16');
    localStorage.setItem = original;
    assert.ok(storage.useVacationToday(now).success);
    localStorage.setItem = failLectures;
    assert.throws(()=>storage.cancelVacationToday(now), /write failure/);
    assert.equal(storage.isVacationDate('2026-12-16'),true);
    assert.equal(storage.getLectures()[0].reviews[0].targetDate,'2026-12-17');
  } finally {
    localStorage.setItem = original;
  }
});

test('the anniversary vacation can be reserved in one action before December 24 and leaves the monthly quota alone', () => {
  memory.clear();
  for (const day of ['01','02','03','04']) assert.ok(storage.useVacationToday(at('2026-12-' + day)).success);
  const reviews=[
    {id:'past',targetDate:'2026-12-23'},
    {id:'first',targetDate:'2026-12-24'},
    {id:'second',targetDate:'2026-12-25'},
    {id:'complete',targetDate:'2026-12-24',isCompleted:true},
    {id:'skipped',targetDate:'2026-12-25',isSkipped:true},
    {id:'future',targetDate:'2026-12-31'},
  ];
  localStorage.setItem(lecturesKey,JSON.stringify([{id:'anniversary',subject:'재무',reviews}]));
  const now=at('2026-12-23');
  assert.equal(storage.getChristmasVacationPlan('2026-12-24').days,2);
  assert.equal(storage.reserveChristmasVacation(at('2026-12-25')).success,false);
  assert.equal(storage.reserveChristmasVacation(at('2027-12-24')).success,false);
  assert.deepEqual(storage.reserveChristmasVacation(now),{success:true,date:'2026-12-24',days:2,count:3});
  assert.equal(storage.reserveChristmasVacation(now).success,false);
  assert.equal(storage.isChristmasVacationDate('2026-12-23'),false);
  for (const date of ['2026-12-24','2026-12-25']) {
    assert.ok(storage.isChristmasVacationDate(date));
    assert.equal(storage.isLegacyRestDay(date),false);
  }
  const entry=storage.getCancellableChristmasVacation('2026-12-23');
  assert.deepEqual([entry.startDate,entry.endDate,entry.specialVacation],['2026-12-24',CHRISTMAS_VACATION_DATE,CHRISTMAS_VACATION_ID]);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,4);
  const dates=()=>storage.getLectures().find(item=>item.id==='anniversary').reviews.map(r=>r.targetDate);
  assert.deepEqual(dates(),['2026-12-23','2026-12-26','2026-12-27','2026-12-24','2026-12-25','2027-01-02']);
  const newLecture=storage.addLecture('재무','예약 뒤 추가한 강의','2026-12-25');
  assert.equal(newLecture.reviews[0].targetDate,'2026-12-26');
  const backup=storage.getAllData();
  memory.clear();
  assert.ok(storage.importData(backup,{replace:true}));
  assert.ok(storage.isChristmasVacationDate('2026-12-25'));
  assert.equal(storage.cancelChristmasVacation(at('2026-12-25')).success,false);
  assert.equal(storage.cancelChristmasVacation(now).count,4);
  assert.deepEqual(dates(),reviews.map(r=>r.targetDate));
  assert.equal(storage.getLectures().find(item=>item.id===newLecture.id).reviews[0].targetDate,'2026-12-25');
  assert.equal(storage.isChristmasVacationDate('2026-12-24'),false);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,4);
});

test('an existing special day is kept when booking the missing day, and an ordinary overlap blocks booking', () => {
  memory.clear();
  const first='2026-12-24';
  const second=CHRISTMAS_VACATION_DATE;
  assert.ok(storage.useVacationToday(at(first)).success);
  assert.equal(storage.reserveChristmasVacation(at(first)).success,false);
  assert.equal(storage.isChristmasVacationDate(first),false);
  const [ordinary]=storage.getVacations();
  const legacy={...ordinary,specialVacation:CHRISTMAS_VACATION_ID,countsTowardQuota:false};
  localStorage.setItem(vacationKey,JSON.stringify([legacy]));
  localStorage.setItem(lecturesKey,JSON.stringify([{id:'existing',subject:'재무',reviews:[{id:'r',targetDate:second}]}]));
  assert.equal(storage.reserveChristmasVacation(at(first)).days,1);
  assert.equal(storage.getLectures()[0].reviews[0].targetDate,'2026-12-26');
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,0);
  assert.ok(storage.isChristmasVacationDate(first));
  assert.ok(storage.isChristmasVacationDate(second));
  assert.ok(storage.cancelChristmasVacation(at(first)).success);
  assert.ok(storage.isChristmasVacationDate(first));
  assert.equal(storage.isChristmasVacationDate(second),false);
  assert.equal(storage.getLectures()[0].reviews[0].targetDate,second);
});

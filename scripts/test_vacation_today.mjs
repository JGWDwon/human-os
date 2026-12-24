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

test('anniversary special vacation is available December 24 and 25 in 2026 without using the monthly quota', () => {
  memory.clear();
  for (const day of ['01','02','03','04']) {
    assert.ok(storage.useVacationToday(at('2026-12-' + day)).success);
  }
  assert.equal(storage.getMonthlyVacationQuota('2026-12').remaining,0);
  for (const date of ['2026-12-23','2026-12-26','2027-12-24','2027-12-25']) {
    assert.equal(storage.useVacationToday(at(date),{christmas:true}).success,false);
    assert.equal(storage.isVacationDate(date),false);
  }
  const date=CHRISTMAS_VACATION_DATE;
  const now=at(date);
  const reviews=[
    {id:'past',targetDate:'2026-12-24'},
    {id:'today',targetDate:date},
    {id:'complete',targetDate:date,isCompleted:true},
    {id:'skipped',targetDate:date,isSkipped:true},
    {id:'future',targetDate:'2026-12-31'},
  ];
  localStorage.setItem(lecturesKey,JSON.stringify([
    {id:'finance',subject:'재무',reviews},
    {id:'cost',subject:'원가',reviewMode:'pattern',reviews},
    {id:'general',subject:'세회',reviews}
  ]));
  assert.equal(storage.useVacationToday(now).success,false);
  assert.equal(storage.useVacationToday(now,{christmas:true}).count,6);
  const entry=storage.getCancellableVacationToday(date);
  assert.equal(entry.specialVacation,CHRISTMAS_VACATION_ID);
  assert.equal(storage.isChristmasVacationDate(date),true);
  assert.equal(storage.isChristmasVacationDate('2026-12-01'),false);
  assert.equal(entry.countsTowardQuota,false);
  assert.equal(entry.reviewOnly,true);
  assert.equal(storage.isLegacyRestDay(date),false);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,4);
  assert.equal(storage.useVacationToday(now,{christmas:true}).success,false);
  assert.equal(storage.useVacationToday(now).success,false);
  for (const lecture of storage.getLectures()) {
    assert.deepEqual(lecture.reviews.map(r=>r.targetDate),['2026-12-24','2026-12-26',date,date,'2027-01-01']);
  }
  const backup=storage.getAllData();
  memory.clear();
  assert.ok(storage.importData(backup,{replace:true}));
  assert.equal(storage.getCancellableVacationToday(date).specialVacation,CHRISTMAS_VACATION_ID);
  assert.equal(storage.cancelVacationToday(at('2026-12-26')).success,false);
  const newLecture=storage.addLecture('원가','당일 새 일정',date);
  assert.equal(newLecture.reviews[0].targetDate,'2026-12-26');
  assert.equal(storage.cancelVacationToday(now).count,7);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,4);
  assert.equal(storage.isVacationDate(date),false);
  assert.equal(storage.getLectures().find(l=>l.id===newLecture.id).reviews[0].targetDate,date);
  assert.equal(storage.useVacationToday(now,{christmas:true}).success,true);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,4);
});

test('December 24 and 25 can each be registered and cancelling the 25th retains the 24th', () => {
  memory.clear();
  const first='2026-12-24';
  const second=CHRISTMAS_VACATION_DATE;
  localStorage.setItem(lecturesKey,JSON.stringify([{id:'anniversary',subject:'재무',reviews:[
    {id:'r',targetDate:first},
  ]}]));
  const target=()=>storage.getLectures()[0].reviews[0].targetDate;
  assert.ok(storage.useVacationToday(at(first),{christmas:true}).success);
  assert.equal(target(),second);
  assert.ok(storage.useVacationToday(at(second),{christmas:true}).success);
  assert.equal(target(),'2026-12-26');
  assert.ok(storage.isChristmasVacationDate(first));
  assert.ok(storage.isChristmasVacationDate(second));
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,0);
  assert.ok(storage.cancelVacationToday(at(second)).success);
  assert.equal(target(),second);
  assert.ok(storage.isChristmasVacationDate(first));
  assert.equal(storage.isChristmasVacationDate(second),false);
});

test('a previously used ordinary vacation on Christmas cannot be duplicated as special leave', () => {
  memory.clear();
  const now=at(CHRISTMAS_VACATION_DATE);
  assert.ok(storage.useVacationToday(now).success);
  assert.equal(storage.useVacationToday(now,{christmas:true}).success,false);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,1);
  assert.ok(storage.cancelVacationToday(now).success);
  assert.ok(storage.useVacationToday(now,{christmas:true}).success);
  assert.equal(storage.getMonthlyVacationQuota('2026-12').used,0);
});

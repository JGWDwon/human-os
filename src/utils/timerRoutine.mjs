const seoulClock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Seoul', weekday:'short', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});

const minutes = time => Number(time.slice(0,2)) * 60 + Number(time.slice(3));
const monthDay = date => date.slice(5).split('-').map(Number).join('/');
const freeTime = '자유시간 및 취침 준비';

export const ROUTINE_PHASES = [
  {start:'2026-12-26', end:'2027-01-01', name:'1단계 · 생활 리듬 정착', endTime:'20:00', evening:'선택 복습', goal:'6~7시간'},
  {start:'2027-01-02', end:'2027-01-08', name:'2단계 · 저녁 공부 습관화', endTime:'19:30', evening:'저녁 공부', goal:'7~7시간 30분'},
  {start:'2027-01-09', end:'2027-01-15', name:'3단계 · 공부량 확대', endTime:'20:00', evening:'저녁 공부', goal:'7시간 30분~8시간'},
  {start:'2027-01-16', end:'2027-01-22', name:'4단계 · 집중 수험기', endTime:'20:30', evening:'저녁 공부', goal:'8~8시간 30분'},
  {start:'2027-01-23', end:null, name:'정착 및 유지', endTime:'20:30', evening:'저녁 공부', goal:'8~9시간'},
];

export function routinePhasePeriod(phase) {
  return `${monthDay(phase.start)}~${phase.end ? monthDay(phase.end) : '계속'}`;
}

const row = (start, weekday, hospital = weekday, weekend = weekday, weekdayPlan = weekday, weekendPlan = weekend) =>
  ({start, weekday, hospital, weekend, weekdayPlan, weekendPlan});

const daytime = [
  row('05:30','기상 및 준비'),
  row('06:00','공부 2시간','공부 2시간','공부 2시간','공부','공부'),
  row('08:30','청소·운동·귀가','청소·운동·귀가','청소·식사·공부 1시간','운동·식사','청소·식사·공부'),
  row('10:50','식사','병원','공부','운동·식사','공부'),
  row('11:20','공부 30분','11:50까지 병원, 이후 식사','공부','공부','공부'),
  row('12:00','공부','식사 및 정비','점심 식사'),
  row('12:20','공부','공부','식사 후 공부'),
  row('15:00','휴식'),
  row('15:30','공부 2시간','공부 2시간','공부 2시간','공부','공부'),
  row('18:00','저녁 식사 및 휴식'),
];

const rowsFor = phase => [
  ...daytime,
  ...(phase ? [row('19:00',phase.evening)] : []),
  row(phase?.endTime ?? '19:00',freeTime),
  row('21:30','수면'),
].map((entry,index,rows) => ({...entry, end:rows[(index+1) % rows.length].start}));

export function getTimerRoutine(now) {
  const {year,month,day,weekday,hour,minute} = Object.fromEntries(seoulClock.formatToParts(now).map(({type,value}) => [type,value]));
  const date = `${year}-${month}-${day}`;
  const time = Number(hour) * 60 + Number(minute);
  const dayType = weekday === 'Sat' || weekday === 'Sun' ? 'weekend' : 'weekday';
  const phase = ROUTINE_PHASES.findLast(item => item.start <= date);
  const rows = rowsFor(phase);
  const currentRow = rows.findLast(entry => minutes(entry.start) <= time) ?? rows.at(-1);
  const segments = [];
  for (const entry of rows) {
    const label = entry[`${dayType}Plan`];
    const previous = segments.at(-1);
    if (previous?.label === label) previous.end = entry.end;
    else segments.push({start:entry.start,end:entry.end,label});
  }
  const index = segments.findLastIndex(entry => minutes(entry.start) <= time);
  const current = segments.at(index);
  const next = segments[(index + 1) % segments.length];
  const nextLabel = current.label === '운동·식사' && next.label === '공부' ? '공부 재개' : next.label;

  return {date,dayType,phase,rows,currentRow:currentRow.start,current,next:{start:next.start,label:nextLabel},
    hospitalNote:dayType === 'weekday' && time >= minutes('08:30') && time < minutes('12:20')};
}

export const routineStartNotice = `${monthDay(ROUTINE_PHASES[0].start)} 시작 예정`;

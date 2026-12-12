// Pure candidate interval model. Calendar dates are explicit; no guessed legacy dates.
const DAY=1440;
export function minute(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)) throw Error('Invalid date/time');
  const d=Date.parse(date+'T00:00:00Z'); const [h,m]=time.split(':').map(Number);
  if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==date||h>23||m>59) throw Error('Invalid date/time');
  return d/60000+h*60+m;
}
export function interval(startDate,startTime,endDate,endTime,type){
 const start=minute(startDate,startTime),end=minute(endDate,endTime); if(end<=start)throw Error('Invalid interval');return {start,end,type};
}
export function plannerClip(date,event){const start=minute(date,'05:00'),end=start+DAY;const a=Math.max(start,event.start),b=Math.min(end,event.end);return b>a?{start:a-start,end:b-start,type:event.type}:null;}
export function overlaps(events){const out=[];for(let i=0;i<events.length;i++)for(let j=i+1;j<events.length;j++){const start=Math.max(events[i].start,events[j].start),end=Math.min(events[i].end,events[j].end);if(end>start)out.push({i,j,minutes:end-start});}return out;}
export function sleepInterval(wakeDate,bedTime,wakeTime,kind){if(!['prev','same'].includes(kind))throw Error('Unknown bed date');const wake=minute(wakeDate,wakeTime),bed=minute(wakeDate,bedTime)-(kind==='prev'?DAY:0);if(wake<=bed||wake-bed>DAY)throw Error('Invalid sleep interval');return {start:bed,end:wake,type:'sleep'};}
// The storage key is the calendar date of the end of a session.
export function sessionInterval(day,startTime,endTime,type){
 const end=minute(day,endTime);let start=minute(day,startTime);if(start>end)start-=DAY;if(start===end)throw Error('Empty session');return {start,end,type};
}
export function unionMinutes(events){
 const sorted=[...events].sort((a,b)=>a.start-b.start);let total=0,end=-Infinity;
 for(const e of sorted){total+=Math.max(0,e.end-Math.max(e.start,end));end=Math.max(end,e.end);}return total;
}

export function inferBedDateType(bedTime,wakeTime){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(bedTime||'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(wakeTime||'')||bedTime===wakeTime)return null;
 return bedTime>wakeTime?'prev':'same';
}

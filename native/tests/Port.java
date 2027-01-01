package kr.humanos.study.orbit36;
import org.json.*;
import java.time.*;
import java.util.*;
import java.nio.file.*;
import static kr.humanos.study.orbit36.Data.*;
public class Port {
 public static void main(String[] args)throws Exception{
  Data d=new Data(obj(),Check.read("assets/map.json"),Check.read("assets/guide.json"),obj());
  Records r=new Records(d);LocalDate date=LocalDate.of(2026,12,1);
  r.addSubject("연습");assert r.enabled("연습")&&!r.enabled("기존");r.register("연습","범위",date);
  List<Round> rounds=d.range(date,date.plusDays(30));assert rounds.size()==5&&rounds.get(1).date().equals(date.plusDays(4));
  try{r.result(rounds.get(0),"skip");throw new AssertionError();}catch(IllegalArgumentException expected){}
  JSONObject lecture=rounds.get(0).l;
  for(int i=0;i<4;i++)r.result(rounds.get(i),"high");assert lecture.getInt("score14")==100;
  r.result(rounds.get(1),"skip");assert lecture.getInt("score14")==80;
  r.result(rounds.get(2),"mid");assert lecture.getInt("score14")==70&&lecture.getString("verdict14").equals("recommend");
  r.result(rounds.get(2),"undo");assert !lecture.has("score14");r.result(rounds.get(2),"low");assert lecture.getString("verdict14").equals("required");
  r.manual(date,LocalTime.of(6,0),LocalTime.of(6,35),FIN,"lecture");assert d.total(date)==35;
  try{r.manual(date,LocalTime.of(6,30),LocalTime.of(7,0),FIN,"lecture");throw new AssertionError();}catch(IllegalArgumentException expected){}
  r.remove(date,d.pomo.getJSONObject(date.toString()).getJSONArray("timestamps").getJSONObject(0));assert d.total(date)==0&&d.sessions.getJSONArray(date.toString()).length()==0;
  r.manual(date,LocalTime.of(7,0),LocalTime.of(7,43),FIN,"lecture");
  d.register(FIN,"1-4",1,4,date);List<Round> pattern=d.range(date,date.plusDays(30));pattern.removeIf(a->a.f==null);
  assert pattern.get(1).date().equals(date.plusDays(3));
  Round last=pattern.get(4);List<Q> qs=d.queue(last);assert qs.size()==4;
  for(Q q:qs)d.mark(last,q,"△");
  Data copy=new Data(new JSONObject(d.pack()),d.cat,obj(),obj());Round restored=copy.range(last.date(),last.date()).get(0);
  for(Q q:copy.queue(restored))assert copy.grade(restored,q,30).equals("△");
  d.vacations.put(obj("startDate","2026-12-02","endDate","2026-12-02"));
  r.register("기존","기존",date);assert d.range(date.plusDays(5),date.plusDays(5)).size()==1;
  assert units(14)==0&&units(15)==1&&units(50)==2&&units(90)==4;
  Data childCopy=new Data(new JSONObject(d.pack()),d.cat,obj(),obj());Records rec=new Records(childCopy);
  LocalDate now=date.plusDays(45);Map<Round,LocalDate> plan=rec.plan(now,true,3);
  Map<LocalDate,Integer> capacity=new HashMap<>();for(Map.Entry<Round,LocalDate> item:plan.entrySet()){
   assert !item.getKey().done()&&!item.getValue().isBefore(now)&&!childCopy.holiday(item.getValue());assert capacity.merge(item.getValue(),1,Integer::sum)<=3;
  }
  assert !plan.isEmpty();assert rec.plan(now,false,2).size()==plan.size();
  Round active=childCopy.range(date,date).stream().filter(a->a.f!=null).findFirst().get();
  long start=date.atTime(10,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
  childCopy.focus(start,start+1800000,FIN,"review","A",true,active.key());
  assert childCopy.total(date)==73;
  rec.reset(active,true);assert childCopy.total(date)==43;
  childCopy.focus(start,start+1800000,FIN,"review","B",true,active.key());
  rec.reset(active,false);assert childCopy.total(date)==73;
  childCopy.focus(start+1800000,start+2400000,FIN,"review","C",true,active.key());
  rec.clear(date);assert childCopy.total(date)==0&&active.at(1,false).getJSONObject("timer").getLong("spent")==0;
  System.out.println("Time reconciliation and smart distribution OK");
  Files.writeString(Path.of("build/port.json"),d.pack());System.out.println("General, scores, manual sessions, skips, holidays, Day30 passed");
 }
}

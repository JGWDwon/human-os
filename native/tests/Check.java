package kr.humanos.study.orbit36;
import java.time.*;
import java.util.*;
import org.json.*;
import java.nio.file.*;
import static kr.humanos.study.orbit36.Data.*;
public class Check{
 static JSONObject read(String path)throws Exception{return new JSONObject(Files.readString(Path.of(path)));}
 static void reviewHistory(JSONObject map,JSONObject guide,String sub)throws Exception{
   Data d=new Data(obj(),map,guide,obj());LocalDate date=LocalDate.of(2027,1,1);
   d.register(sub,"1",1,1,date);
   List<Round> rounds=d.range(date,date.plusDays(31));
   Round day1=rounds.get(0),day4=rounds.get(1),day7=rounds.get(2),day14=rounds.get(3),day30=rounds.get(4);
   Q a=d.queue(day1).get(0),b=d.queue(day1).get(1);
   d.mark(day1,a,"△");d.mark(day4,a,"×");d.mark(day7,a,"—");
   assert pending(d.grade(day7,a,7))&&d.queue(day14).size()==1;
   d.mark(day7,a,"○");assert d.queue(day14).isEmpty();
   d.mark(day7,a,"×");d.mark(day14,a,"△");d.mark(day7,a,"○");
   assert d.queue(day14).size()==1&&d.queue(day30).get(0).text().equals(a.text());
   d.mark(day30,a,"○");d.mark(day14,a,"○");d.mark(day7,b,"×");d.mark(day14,b,"×");
   List<Q> obj=new ArrayList<>();for(Q q:d.queue(day4))if(q.obj())obj.add(q);
   assert !obj.isEmpty();for(Q q:obj)d.mark(day4,q,"○");
   Q first=obj.get(0);assert day4.at(4,false).getJSONObject("objectiveChecks").getBoolean(first.pid);
   d.mark(day4,first,"—");assert !day4.at(4,false).getJSONObject("objectiveChecks").getBoolean(first.pid);
   Data restored=new Data(new JSONObject(d.pack()),map,guide,obj());
   Round test=restored.range(day30.date(),day30.date()).get(0);List<Q> sample=restored.queue(test);
   assert sample.size()==1&&sample.get(0).text().equals(a.text())&&restored.grade(test,sample.get(0),30).equals("○");
   System.out.println(sub+" Day 14 fallback, Day 30 stability and pending objective checks passed");
 }
 public static void main(String[] argv)throws Exception{
  JSONObject guide=read("assets/guide.json"),map=read("assets/map.json");
  if(argv.length>0){
   JSONObject orig=read(argv[0]);Data copy=new Data(read(argv[0]),map,guide,obj());JSONObject restored=new JSONObject(copy.pack());
   for(String k:orig.keySet()){
    assert restored.length()==orig.length();
    if(orig.opt(k) instanceof String&&orig.getString(k).startsWith("{"))assert new JSONObject(orig.getString(k)).similar(new JSONObject(restored.getString(k))):k;
    else if(orig.opt(k) instanceof String&&orig.getString(k).startsWith("["))assert new JSONArray(orig.getString(k)).similar(new JSONArray(restored.getString(k))):k;
    else assert obj("v",orig.get(k)).similar(obj("v",restored.get(k))):k;
   }
   System.out.println("roundtrip passed");for(Round a:copy.range(null,LocalDate.of(2200,1,1)))copy.queue(a);
  }
  for(String sub:new String[]{FIN,COST}){
   reviewHistory(map,guide,sub);
   Data d=new Data(obj(),map,guide,obj());LocalDate date=LocalDate.of(2027,1,1);int count=(sub.equals(FIN)?70:35);
   d.register(sub,"1–2",1,count,date);
   List<Round> all=d.range(date,date.plusDays(31));assert all.size()==5;
   int e=d.queue(all.get(0)).size(),even=0,odd=0;
   for(int i=1;i<=2;i++){
    Round a=all.get(i);int last=0;
    for(Q q:d.queue(a)){assert q.n>=last;last=q.n;
     assert q.page>=1&&q.page<=(sub.equals(FIN)?(q.obj()?591:486):(q.obj()?384:183));
     if(q.obj()){assert q.first==a.day();if(i==1)even++;else odd++;}
    }
   }
   System.out.println(e+" "+even+" "+odd);
   assert even+odd==(sub.equals(FIN)?422:272);
   Data extra=new Data(obj(),map,guide,obj());
   for(int k=101;k<=(sub.equals(FIN)?128:117);k++)extra.register(sub,"별도"+k,k,k,date);
   for(Round r:extra.range(date,date.plusDays(31)))for(Q q:extra.queue(r)){
    assert q.obj()&&q.page>0&&q.page<=(sub.equals(FIN)?591:384);
    if(r.day()==4)even++;else if(r.day()==7)odd++;else throw new Error();
   }
   assert even==(sub.equals(FIN)?250:154)&&odd==(sub.equals(FIN)?263:181);
   if(sub.equals(FIN)){for(Q q:d.queue(all.get(0)))d.mark(all.get(0),q,"○");Files.writeString(Path.of("/tmp/new36.json"),d.pack());}
   System.out.println(sub+" examples "+e+" even "+even+" odd "+odd);
   Round a=all.get(1);Q first=d.queue(a).stream().filter(q->q.obj()).findFirst().get();
   d.mark(a,first,"△");d=new Data(new JSONObject(d.pack()),map,guide,obj());
   Round b=d.range(date,date.plusDays(31)).get(3);assert d.queue(b).size()==1&&d.queue(b).get(0).code.equals(first.code);
   assert d.grade(a,first,4).equals("△");d.mark(b,first,"○");assert d.grade(a,first,4).equals("△");
   d.focus(1700000000000L,1700001800000L,sub,"lecture","same",true);d.focus(1700000000000L,1700001800000L,sub,"lecture","same",true);
   assert d.pomo.getJSONObject(d.pomo.keys().next()).getInt("totalMinutes")==30;
   try{d.register(sub,"duplicate",1,1,date);throw new Error();}catch(IllegalArgumentException expected){}
  }
 }
}

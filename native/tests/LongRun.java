package kr.humanos.study.orbit36;
import java.time.*;
import java.util.*;
import org.json.*;
import java.nio.file.*;
import static kr.humanos.study.orbit36.Data.*;

// Synthetic history only. No network or device files.
public class LongRun {
 static long at(LocalDate date,int hour){return date.atTime(hour,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();}
 public static void main(String[] args)throws Exception{
  JSONObject map=new JSONObject(Files.readString(Path.of("assets/map.json"))),guide=new JSONObject(Files.readString(Path.of("assets/guide.json")));
  Data d=new Data(obj(),map,guide,obj());LocalDate first=LocalDate.of(2026,10,25);
  for(int i=0;i<180;i++){
   LocalDate day=first.plusDays(i);
   if(i<70)d.register(FIN,"재무 "+i,i+1,i+1,day);
   if(i<35)d.register(COST,"원가 "+i,i+1,i+1,day);
   new Records(d).register("재정학","범위 "+i,day);
   new Records(d).register("세법","범위 "+i,day);
   for(int n=0;n<16;n++){
    long start=at(day,6)+n*2400000L;
    String id="d"+i+"-"+n;
    d.focus(start,start+1800000L,n<8?FIN:COST,n<4?"lecture":"review",id,true);
    if(n==15)d.focus(start,start+1800000L,COST,"review",id,true);
   }
   assert d.total(day)==480&&d.minutes(day,"lecture")==120&&d.minutes(day,"review")==360;
   assert d.sessions.getJSONArray(day.toString()).length()==16;
   if(i%15==14)d=new Data(new JSONObject(d.pack()),map,guide,obj());
  }
  List<Round> all=d.range(null,first.plusDays(220));
  int grades=0;
  for(Round a:all)if(a.f!=null){
   for(Q q:d.queue(a)){
    if(q.obj()&&a.day()!=30&&a.day()!=14)assert q.first==a.day();
    d.mark(a,q,new String[]{"○","△","×"}[grades++%3]);
    assert !d.grade(a,q,a.day()).isEmpty();
   }
  }
  Data re=new Data(new JSONObject(d.pack()),map,guide,obj());
  List<Round> again=re.range(null,first.plusDays(220));assert again.size()==all.size();
  for(int i=0;i<all.size();i++){
   Round a=all.get(i),b=again.get(i);assert a.key().equals(b.key());
   for(Q q:d.queue(a))assert d.grade(a,q,a.day()).equals(re.grade(b,q,b.day()));
  }
  long t=System.nanoTime();int rows=0;
  for(int i=0;i<8;i++){
   LocalDate start=first.plusDays(145+i);rows+=d.range(null,start.minusDays(1)).size();
   for(int day=0;day<7;day++){LocalDate date=start.plusDays(day);rows+=d.range(date,date).size();}
  }
  System.out.println("180 days, 2880 blocks + 180 duplicate deliveries, "+all.size()+" reviews, "+grades+" marks, rows "+rows+" time(ms) "+(System.nanoTime()-t)/1000000);
 }
}

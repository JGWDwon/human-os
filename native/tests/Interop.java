package kr.humanos.study.orbit36;
import org.json.*;
import java.time.*;
import java.nio.file.*;
import static kr.humanos.study.orbit36.Data.*;
public class Interop{
 public static void main(String[] args)throws Exception{
  LocalDate start=LocalDate.of(2026,12,20);
  JSONObject catalog=Check.read("assets/map.json"),guide=Check.read("assets/guide.json");
  Data d=new Data(obj(),catalog,guide,obj());
  for(String s:new String[]{FIN,COST}){
   d.register(s,"테스트",1,3,start);d.register(s,"별도",101,101,start);
  }
  long stamp=1797780000000L;
  for(Round a:d.range(start,start.plusDays(30))){
   if(a.day()==30)continue;
   d.focus(stamp,stamp+1200000L,a.sub(),"review",uid(),true,a.key());stamp+=1500000L;
   for(Q q:d.queue(a))d.mark(a,q,q.obj()?"△":"○");
   for(Q q:d.queue(a))if(q.obj()&&a.day()!=14)assert a.at(a.day(),false).getJSONObject("objectiveChecks").getBoolean(q.pid);
   if(a.day()==14)for(Q q:d.queue(a))assert q.obj();
   a.finish(true);
  }
  String json=d.pack();Data again=new Data(new JSONObject(json),catalog,guide,obj());
  assert again.marks.length()==d.marks.length()&&d.marks.length()>0;
  Files.writeString(Path.of("build/synthetic.json"),json);
  System.out.println("OK: "+d.marks.length()+" marks");
 }
}

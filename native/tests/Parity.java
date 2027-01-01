package kr.humanos.study.orbit36;
import java.time.*;
import java.util.*;
import java.nio.file.*;
import org.json.*;
import static kr.humanos.study.orbit36.Data.*;
public class Parity{
 static Data fresh()throws Exception{return new Data(obj(),Check.read("assets/map.json"),Check.read("assets/guide.json"),obj());}
 static void denied(Runnable r){try{r.run();throw new AssertionError();}catch(IllegalArgumentException ok){}}
 public static void main(String[] args)throws Exception{
  Data d=fresh();LocalDate t=LocalDate.of(2027,1,1);LocalDateTime time=t.atTime(21,59);
  d.register(FIN,"1-2",1,2,t);Continuity c=new Continuity(d);
  JSONObject v=c.plan(t.plusDays(1),t.plusDays(4),0,time);
  denied(()->c.plan(t.plusDays(1),t.plusDays(2),0,time.plusMinutes(1)));
  assert c.apply(v,false)==4;assert c.used(YearMonth.from(t),false)==4;
  denied(()->c.plan(t.plusDays(9),t.plusDays(9),0,time));
  denied(()->c.plan(t,t,1,time));assert c.plan(t,t,2,time).getBoolean("countsTowardQuota")==false;
  Round moved=d.range(t.plusDays(7),t.plusDays(7)).get(0);set(moved.r,"targetDate",t.plusDays(15).toString());
  assert c.apply(v,true)==3;assert moved.date().equals(t.plusDays(15));assert d.vacations.length()==0;
  for(int i=0;i<2;i++){LocalDate x=t.plusDays(i);c.apply(c.plan(x,x,1,x.atTime(10,0)),false);}
  denied(()->c.plan(t.plusDays(2),t.plusDays(2),1,time.plusDays(2)));
  JSONObject log=child(d.logs,t.toString());set(log,"bedDate",t.toString());set(log,"bedTime","04:00");set(log,"wakeTime","09:30");
  assert c.detect(time,"sleep",obj("enabled",false))==null;
  assert c.detect(time,"sleep",obj()).getJSONArray("items").length()==2;
  assert c.detect(time,"sleep",obj())==null;
  set(d.root,"meals",obj(t.toString(),new JSONArray().put(obj("id","one","menu","계란찜, 닭가슴살,아몬드","endTime","09:56"))).toString());assert c.detect(time,"meal",obj())==null;
  set(d.root,"meals",d.root.getString("meals").replace("아몬드","외식"));assert c.detect(time,"meal",obj())!=null;
  long start=t.atTime(12,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
  for(int i=0;i<6;i++)d.focus(start+1800000L*i,start+1800000L*(i+1),FIN,"review","test"+i,true);
  assert c.detect(t.atTime(15,0),"study",obj())!=null;assert c.detect(t.atTime(15,1),"study",obj())==null;
  d.focus(start+10800000L,start+12600000L,FIN,"lecture","lecture",true);assert c.study(t.atTime(15,31),180,120)==null;
  c.event(time,new JSONArray(),"delay");
  JSONObject stroke=obj("type","per","col","#112233","pts",new JSONArray("[[0,0],[258.475,100]]"));
  JSONObject payload=obj("key","ink12:재무:abc-123/def-456","db",obj("v",1,"sheets",obj("0-22",new JSONArray().put(stroke)),"results",obj("4:1:o:4","△")));
  Path root=Files.createTempDirectory("ink37");JSONObject dims=obj("financeP:123",new JSONArray().put(21,516.95));
  Legacy old=new Legacy(payload,dims,d,root.toFile());assert old.marks==1&&old.files.size()==1;old.install(root.toFile(),d);
  Legacy twice=new Legacy(payload,dims,d,root.toFile());assert twice.marks==0&&twice.files.size()==0;
  try(java.io.DataInputStream in=new java.io.DataInputStream(Files.newInputStream(root.resolve("ink-financeP-22")))){
    assert in.readInt()==1&&in.readInt()==0&&in.readInt()==0xff112233&&in.readBoolean()&&in.readInt()==2;
    in.readFloat();in.readFloat();assert Math.abs(in.readFloat()-400)<.01;
  }
  InkCheck.validate(root.resolve("ink-financeP-22").toFile());
  for(byte[] broken:new byte[][]{{},{-1,-1,-1,-1},{0,0,0,1},{0,0,0,0,1}}){
    Path bad=Files.write(root.resolve("bad"),broken);
    try{InkCheck.validate(bad.toFile());throw new AssertionError();}catch(java.io.IOException expected){}
  }
  Files.writeString(Path.of("build/parity.json"),d.pack());
  System.out.println("Vacation, recovery, meal, ink and grade migration passed.");
 }
}

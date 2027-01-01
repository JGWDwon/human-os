package kr.humanos.study.orbit36;
import org.json.*;
import java.time.*;
import java.util.*;
import static kr.humanos.study.orbit36.Data.*;
final class Records{
 final Data d;
 Records(Data data){d=data;}
 void addSubject(String subject){
  if(d.root.isNull("scoringEnabledAt"))set(d.root,"scoringEnabledAt",now());
  JSONArray subjects=arr(d.root,"subjectRegistrations");
  for(JSONObject entry:list(subjects))if(subject.equals(entry.optString("name")))return;
  subjects.put(obj("name",subject,"registeredAt",now()));
 }
 boolean enabled(String subject){
  try{Instant at=Instant.parse(d.root.getString("scoringEnabledAt"));
   for(JSONObject e:list(d.root.optJSONArray("subjectRegistrations")))if(subject.equals(e.optString("name")))return !Instant.parse(e.getString("registeredAt")).isBefore(at);
  }catch(Exception ignore){}return false;
 }
 void register(String subject,String title,LocalDate date){
  if(title.trim().isEmpty()||subject.trim().isEmpty()||subject.equals(FIN)||subject.equals(COST))throw new IllegalArgumentException();
  String id=uid();JSONArray reviews=new JSONArray();
  for(int day:DAYS){
   LocalDate dt=date;if(day==1)dt=d.adjust(date);else for(int i=0;i<day;i++)dt=d.adjust(dt.plusDays(1));
   reviews.put(obj("id","rev_"+id+"_"+day,"dayOffset",day,"targetDate",dt.toString(),"isCompleted",false,"completedAt",null,"isSkipped",false,"skippedAt",null,"markedOnly",false));
  }
  d.lectures.put(obj("id","lec_"+id,"subject",subject,"title",title.trim(),"registeredAt",now(),"dateAdded",date.toString(),"scoringEnabled",enabled(subject),"reviews",reviews));
 }
 void result(Round a,String status){result(a,status,false);}
 void result(Round a,String status,boolean keep){
  if(status.equals("skip")&&a.day()==1)throw new IllegalArgumentException();
  boolean yes=!status.equals("skip")&&!status.equals("undo");
  if(!keep)a.finish(yes);set(a.r,"isSkipped",status.equals("skip"));set(a.r,"skippedAt",status.equals("skip")?now():null);if(!keep)set(a.r,"markedOnly",false);
  if(!a.l.optBoolean("scoringEnabled")||a.f!=null)return;
  if(yes){set(a.r,"achievement",status);set(a.r,"difficulty",status.equals("high")?"easy":status.equals("low")?"hard":"normal");}
  else {a.r.remove("achievement");a.r.remove("difficulty");}
  for(String k:new String[]{"score14","verdict14","score14CalculatedAt","score14Breakdown"})a.l.remove(k);
  JSONObject detail=obj();int score=0;
  int[][] values={{15,10,5},{20,13,6},{30,20,10},{35,20,10}};
  for(int i=0;i<4;i++){
   JSONObject x=null;for(JSONObject r:list(a.l.optJSONArray("reviews")))if(r.optInt("dayOffset")==DAYS[i])x=r;
   if(x==null||!x.optBoolean("isCompleted")&&(i==0||!x.optBoolean("isSkipped")))return;
   boolean skip=!x.optBoolean("isCompleted");String rank=x.optString("achievement",x.optString("difficulty"));
   int j=rank.equals("easy")||rank.equals("high")?0:rank.equals("hard")||rank.equals("low")?2:1;
   int v=skip?0:values[i][j];score+=v;
   set(detail,""+DAYS[i],obj("achievement",skip?"skipped":new String[]{"high","mid","low"}[j],"score",v,"maxScore",values[i][0],"skipped",skip));
  }
  set(a.l,"score14",score);set(a.l,"verdict14",score<70?"required":score<80?"recommend":"pass");set(a.l,"score14Breakdown",detail);set(a.l,"score14CalculatedAt",now());
 }
 void manual(LocalDate date,LocalTime from,LocalTime to,String sub,String act){
  ZoneId zone=ZoneId.systemDefault();long start=date.atTime(from).atZone(zone).toInstant().toEpochMilli(),end=date.atTime(to).atZone(zone).toInstant().toEpochMilli();
  if(end<=start||end>System.currentTimeMillis())throw new IllegalArgumentException("지난 시간 범위로 입력하세요.");
  // Timed sessions crossing midnight are stored under their starting date.
  for(LocalDate source:new LocalDate[]{date.minusDays(1),date}){
   JSONObject day=d.pomo.optJSONObject(source.toString());if(day==null)continue;
   for(JSONObject x:list(day.optJSONArray("timestamps")))try{
    LocalDateTime a=source.atTime(LocalTime.parse(x.getString("startTime"))),b=source.atTime(LocalTime.parse(x.getString("endTime")));
    if(b.isBefore(a))b=b.plusDays(1);
    if(a.isBefore(date.atTime(to))&&b.isAfter(date.atTime(from)))throw new IllegalArgumentException("겹치는 공부 기록이 있어요.");
   }catch(JSONException|java.time.format.DateTimeParseException ignore){}
  }
  String id="manual_"+uid();d.focus(start,end,sub,act,id,true);
  for(JSONObject x:list(d.pomo.optJSONObject(date.toString()).optJSONArray("timestamps")))if(id.equals(x.optString("focusSegmentId")))set(x,"manual",true);
 }
 void remove(LocalDate date,JSONObject t){
  String key=date.toString(),id=t.optString("focusSegmentId","");JSONObject day=d.pomo.optJSONObject(key);
  if(day==null)throw new IllegalArgumentException();if(t.optJSONObject("financeSession")!=null)id=t.optJSONObject("financeSession").optString("sessionId",id);
  JSONArray stamps=day.optJSONArray("timestamps"),sessions=d.sessions.optJSONArray(key);int i=-1,j=-1;
  for(int n=0;n<stamps.length();n++)if(stamps.opt(n)==t)i=n;
  for(int n=0;sessions!=null&&n<sessions.length();n++){
   JSONObject x=sessions.optJSONObject(n);if(x==null)continue;
   if(!id.isEmpty()?id.equals(x.optString("focusSegmentId"))||id.equals(x.optString("financeSessionId")):x.isNull("focusSegmentId")&&x.isNull("financeSessionId")&&x.optString("subject").equals(t.optString("subject"))&&x.optString("activityType").equals(t.optString("activityType"))&&x.optString("type").equals("focus")&&t.optString("startTime").equals(x.optString("startTime"))&&t.optString("endTime").equals(x.optString("endTime"))){
    if(j!=-1)throw new IllegalArgumentException("동일 기록이 여러 건이에요.");j=n;
   }
  }
  if(i<0)throw new IllegalArgumentException("연결된 공부 기록을 확인할 수 없어요.");
  deduct(t);stamps.remove(i);if(j>=0)sessions.remove(j);set(day,"count",Math.max(0,day.optInt("count")-units(t.optInt("minutes"))));set(day,"totalMinutes",Math.max(0,day.optInt("totalMinutes")-t.optInt("minutes")));
 }
 LocalDate after(LocalDate day,int n){for(int i=0;i<n;i++)day=d.adjust(day.plusDays(1));return day;}
 Map<Round,LocalDate> plan(LocalDate today,boolean smart,int limit){
  Map<Round,LocalDate> target=new LinkedHashMap<>();Map<String,LocalDate> anchor=new HashMap<>(),last=new HashMap<>();
  Map<String,Integer> offsets=new HashMap<>(),counts=new HashMap<>();
  if(limit<1)throw new IllegalArgumentException();
  List<Round> rows=d.range(null,LocalDate.of(9998,1,1));
  if(!smart)for(Round a:rows)if(!a.done()&&!a.date().isBefore(today))counts.merge(a.date().toString(),1,Integer::sum);
  rows.removeIf(a->a.done()||!smart&&!a.date().isBefore(today));
  if(smart)rows.sort(Comparator.comparingInt(Round::day));
  for(Round a:rows){
   String id=a.l.optString("id");
   if(!smart){
    LocalDate next=last.containsKey(id)?after(last.get(id),1):d.adjust(today);
    while(counts.getOrDefault(next.toString(),0)>=limit)next=after(next,1);
    counts.merge(next.toString(),1,Integer::sum);last.put(id,next);target.put(a,next);continue;
   }
   // Pattern Day 4 is three days after Day 1. General subjects use +4.
   int offset=a.f!=null?a.day()-1:a.day()==1?0:a.day();
   if(!anchor.containsKey(id)){
    LocalDate source=LocalDate.parse(a.l.optString("dateAdded"));
    LocalDate ideal=a.f!=null?d.adjust(source.plusDays(a.day()-1)):offset==0?d.adjust(source):after(source,offset);
    anchor.put(id,ideal.isBefore(today)?d.adjust(today):ideal);offsets.put(id,offset);
   }
   target.put(a,after(anchor.get(id),offset-offsets.get(id)));
  }
  if(smart){
   rows.sort(Comparator.comparing((Round r)->target.get(r)).thenComparingInt(Round::day).thenComparing(r->r.l.optString("dateAdded")).thenComparing(r->r.l.optString("id")));
   for(Round a:rows){
    LocalDate date=target.get(a);String id=a.l.optString("id");
    if(last.containsKey(id)&&!date.isAfter(last.get(id)))date=after(last.get(id),1);
    for(int step=0;;step++){
     if(step>=180)throw new IllegalArgumentException();
     String k=date.toString(),s=k+"/s/"+a.sub(),g=s+"/"+a.day(),day30=k+"/30";
     if(counts.getOrDefault(k,0)>=limit||counts.getOrDefault(g,0)>=(step<90?1:step<140?2:Integer.MAX_VALUE)
      ||step<60&&(a.day()==30&&counts.getOrDefault(day30,0)>=(limit>=4?2:1)||limit>=3&&counts.getOrDefault(s,0)>=Math.max(2,Math.ceil(limit*.6)))){
       date=after(date,1);continue;
     }
     for(String key:new String[]{k,s,g})counts.merge(key,1,Integer::sum);if(a.day()==30)counts.merge(day30,1,Integer::sum);
     last.put(id,date);target.put(a,date);break;
    }
   }
  }
  target.entrySet().removeIf(e->e.getKey().date().equals(e.getValue()));return target;
 }
 void deduct(JSONObject t){
  JSONObject link=t.optJSONObject("financeSession");if(link==null)return;
  JSONObject rec=find(d.records,link.optString("lectureId"));if(rec==null)return;
  JSONObject rounds=rec.optJSONObject("rounds");if(rounds==null)return;
  JSONObject round=rounds.optJSONObject(link.optString("reviewId"));if(round==null)return;
  JSONObject timer=round.optJSONObject("timer");if(timer==null||link.optString("cycle","").isEmpty()||!link.optString("cycle").equals(timer.optString("cycle")))return;
  long spent=timer.optLong("spent"),target=timer.optLong("targetMs",spent+timer.optLong("left"));
  long next=Math.max(0,spent-Math.max(0,link.optLong("elapsedMs")));
  set(timer,"spent",next);set(timer,"left",Math.max(0,target-next));if(round.isNull("completedAt")&&target>next&&timer.optString("status").equals("expired"))set(timer,"status","manual");
 }
 void reset(Round a,boolean logs){
  JSONObject timer=child(a.at(a.day(),true),"timer");String cycle=timer.optString("cycle","");
  if(logs&&!cycle.isEmpty()){
   for(Iterator<String> it=d.pomo.keys();it.hasNext();){
    String date=it.next();JSONObject day=d.pomo.optJSONObject(date);if(day==null)continue;
    for(JSONObject t:list(day.optJSONArray("timestamps"))){
     JSONObject link=t.optJSONObject("financeSession");if(link!=null&&cycle.equals(link.optString("cycle"))&&a.l.optString("id").equals(link.optString("lectureId"))&&a.r.optString("id").equals(link.optString("reviewId")))remove(LocalDate.parse(date),t);
    }
   }
  }
  long target=timer.optLong("targetMs",timer.optLong("left")+timer.optLong("spent"));set(timer,"cycle",uid());set(timer,"spent",0);set(timer,"left",target);set(timer,"status","idle");set(timer,"since",null);set(timer,"until",null);
 }
 void clear(LocalDate day){
  String date=day.toString();JSONObject p=d.pomo.optJSONObject(date);if(p!=null)for(JSONObject t:list(p.optJSONArray("timestamps")))deduct(t);
  d.pomo.remove(date);JSONArray sessions=d.sessions.optJSONArray(date);
  if(sessions!=null){for(int i=sessions.length()-1;i>=0;i--){JSONObject s=sessions.optJSONObject(i);if(s!=null&&Arrays.asList("focus","pause").contains(s.optString("type")))sessions.remove(i);}if(sessions.length()==0)d.sessions.remove(date);}
 }
}

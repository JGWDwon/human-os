package kr.humanos.study.orbit36;
import java.util.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.json.*;
final class Data{
 static final String FIN="재무", COST="원가";
 static int num(JSONObject p){try{return Integer.parseInt(p.optString("number"));}catch(Exception e){return 0;}}
 static String uid(){return UUID.randomUUID().toString();}
 static JSONObject obj(Object... kv){JSONObject j=new JSONObject();for(int i=0;i<kv.length;i+=2)set(j,(String)kv[i],kv[i+1]);return j;}
 static void set(JSONObject j,String k,Object v){try{j.put(k,v==null?JSONObject.NULL:v);}catch(Exception e){throw new IllegalArgumentException(e);}}
 static JSONObject child(JSONObject j,String k){JSONObject v=j.optJSONObject(k);if(v==null)set(j,k,v=obj());return v;}
 static JSONArray arr(JSONObject j,String k){JSONArray v=j.optJSONArray(k);if(v==null)set(j,k,v=new JSONArray());return v;}
 static List<JSONObject> list(JSONArray a){List<JSONObject> l=new ArrayList<>();if(a!=null)for(int i=0;i<a.length();i++)if(a.optJSONObject(i)!=null)l.add(a.optJSONObject(i));return l;}
 static JSONObject find(JSONArray a,String id){for(JSONObject o:list(a))if(o.optString("id").equals(id))return o;return null;}
 static String pad(int n){return String.format(Locale.US,"%02d",n);}
 static String now(){return Instant.now().toString();}
 static final int[] DAYS={1,4,7,14,30};
 final JSONObject root,cat,pomo,sessions,logs;
 final JSONArray lectures,records,vacations;
 JSONObject marks;
 Data(JSONObject original,JSONObject catalog,JSONObject guide,JSONObject ink)throws Exception{
   root=original;cat=catalog;marks=ink;
   boolean fresh=root.length()==0;
   if(fresh){
    for(String k:"quests pomodoro studySessions dailyLogs meals".split(" "))set(root,k,"{}");
    for(String k:"customQuests diary lectures vacations ddays supplementarySlots".split(" "))set(root,k,"[]");
    set(root,"financeReviews",new JSONArray());set(root,"analysisContext",obj("timeZone","Asia/Seoul"));
    set(root,"theme","dark");set(root,"subjects","[\"재무\",\"원가\",\"세법\",\"재정학\",\"행소\"]");set(root,"subjectOrder",new JSONArray(root.getString("subjects")));set(root,"subjectColors",obj());set(root,"subjectRegistrations",new JSONArray());set(root,"version","1.5");set(root,"selectedSubject",FIN);set(root,"profile","{}");set(root,"scoringEnabledAt",null);
   }
   if(root.isNull("financeReviews"))set(root,"financeReviews",new JSONArray());
   for(String k:new String[]{"pomodoro","dailyLogs","studySessions"})if(root.isNull(k))set(root,k,"{}");
   if(root.isNull("vacations"))set(root,"vacations","[]");
   lectures=new JSONArray(root.getString("lectures"));records=root.getJSONArray("financeReviews");
   pomo=new JSONObject(root.getString("pomodoro"));sessions=new JSONObject(root.getString("studySessions"));
   logs=new JSONObject(root.getString("dailyLogs"));vacations=new JSONArray(root.getString("vacations"));
   for(JSONObject l:list(lectures)){l.getString("id");for(JSONObject r:list(l.getJSONArray("reviews")))LocalDate.parse(r.getString("targetDate"));}
   if(fresh)set(child(root,"analysisContext"),"appUsage",guide);if(root.optJSONObject("orbit36Marks")!=null)marks=root.optJSONObject("orbit36Marks");
 }
 String pack(){if(marks.length()>0||root.has("orbit36Marks"))set(root,"orbit36Marks",marks);set(root,"pomodoro",pomo.toString());set(root,"studySessions",sessions.toString());set(root,"dailyLogs",logs.toString());set(root,"lectures",lectures.toString());return root.toString();}
 static int units(int min){return min<15?0:Math.max(1,Math.round(min/25f));}
 int total(LocalDate d){JSONObject p=pomo.optJSONObject(d.toString());return p==null?0:p.optInt("totalMinutes");}
 int minutes(LocalDate d,String type){JSONObject p=pomo.optJSONObject(d.toString());int mins=0;if(p!=null)for(JSONObject t:list(p.optJSONArray("timestamps")))if(type.equals(t.optString("activityType")))mins+=t.optInt("minutes");return mins;}
 void focus(long start,long stop,String sub,String type,String id,boolean completed){
   focus(start,stop,sub,type,id,completed,"");
 }
 void focus(long start,long stop,String sub,String type,String id,boolean completed,String roundKey){
   if(stop<=start)return;int min=(int)Math.round((stop-start)/60000.0);if(min<1)return;
   LocalDateTime s=LocalDateTime.ofInstant(Instant.ofEpochMilli(start),ZoneId.systemDefault()),e=LocalDateTime.ofInstant(Instant.ofEpochMilli(stop),ZoneId.systemDefault());
   String date=s.toLocalDate().toString();DateTimeFormatter hm=DateTimeFormatter.ofPattern("HH:mm",Locale.US);
   JSONObject p=child(pomo,date);JSONArray stamps=arr(p,"timestamps");
   for(JSONObject t:list(stamps))if(id.equals(t.optString("focusSegmentId")))return;
   JSONObject item=obj("focusSegmentId",id,"time",e.withNano(0).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME),"minutes",min,"startTime",hm.format(s),"endTime",hm.format(e),"subject",sub,"activityType",type,"endReason",completed?"completed":"completed_early");
   stamps.put(item);
   try{for(int i=stamps.length()-1;i>0;i--){JSONObject older=stamps.optJSONObject(i-1);if(older==null||older.optString("time").compareTo(item.optString("time"))<=0)break;stamps.put(i,older);stamps.put(i-1,item);}}catch(JSONException ignored){}
   set(p,"count",p.optInt("count")+units(min));set(p,"totalMinutes",p.optInt("totalMinutes")+min);
   JSONObject session=obj("id","sess_"+id,"type","focus","startTime",hm.format(s),"endTime",hm.format(e),"durationMins",min,"timestamp",start,"subject",sub,"activityType",type,"endReason",item.optString("endReason"),"focusSegmentId",id);
   arr(sessions,date).put(session);
   if(!roundKey.isEmpty())for(Round a:range(null,LocalDate.of(9999,12,31)))if(a.key().equals(roundKey)&&a.f!=null){
    JSONObject timer=child(a.at(a.day(),true),"timer");
    String cycle=timer.optString("cycle",uid());long elapsed=stop-start;
    set(timer,"cycle",cycle);set(timer,"spent",timer.optLong("spent")+elapsed);
    set(timer,"left",Math.max(0L,timer.optLong("left")-elapsed));set(timer,"since",null);set(timer,"until",null);set(timer,"status",completed?"expired":"manual");
    set(item,"financeSession",obj("cycle",cycle,"sessionId",id,"lectureId",a.l.optString("id"),"reviewId",a.r.optString("id"),"startedAt",start,"elapsedMs",elapsed));set(session,"financeSessionId",id);break;
   }
 }
 boolean holiday(LocalDate date){String s=date.toString();for(JSONObject v:list(vacations)){String a=v.optString("startDate",v.optString("date","")),b=v.optString("endDate",a);if(a.length()==10&&s.compareTo(a)>=0&&s.compareTo(b)<=0)return true;}return false;}
 LocalDate adjust(LocalDate d){for(int i=0;i<730&&holiday(d);i++)d=d.plusDays(1);return d;}
 JSONObject pattern(String s,int n){JSONObject catalog=cat.optJSONObject(s);return catalog==null?null:catalog.optJSONObject(""+n);}
 Set<Integer> used(String s){Set<Integer> set=new HashSet<>();for(JSONObject r:list(records))if(s.equals(r.optString("subject"))&&find(lectures,r.optString("id"))!=null)for(JSONObject p:list(r.optJSONArray("patterns")))if(!p.optBoolean("archived"))set.add(num(p));return set;}
 void register(String sub,String name,int lo,int hi,LocalDate date){
   if(name.trim().isEmpty()||lo<1||hi<lo)throw new IllegalArgumentException("강의명과 범위를 확인해 주세요.");
   Set<Integer> used=used(sub);String id=uid();JSONArray patterns=new JSONArray(),reviews=new JSONArray();
   for(int i=lo;i<=hi;i++){
     JSONObject c=pattern(sub,i);if(c==null||used.contains(i))throw new IllegalArgumentException("패턴 "+pad(i)+"의 범위나 중복을 확인하세요.");
     patterns.put(obj("id",uid(),"number",pad(i),"chapter",c.optString("chapter"),"name",c.optString("title"),"questionCount",Math.max(2,Math.min(3,c.optJSONArray("pages").length()-1)),"archived",false,"held",false,"objectivePassed",false,"advancedPassed",false,"corrections",false,"objective","미진입","advanced","미진입"));
   }
   for(int day:lo>100?new int[]{4,7,14}:DAYS)reviews.put(obj("id","rev_"+id+"_"+day,"targetDate",adjust(date.plusDays(day-1)).toString(),"dayOffset",day,"isCompleted",false,"completedAt",null,"isSkipped",false,"skippedAt",null,"markedOnly",false));
   lectures.put(obj("id",id,"subject",sub,"title",name,"registeredAt",now(),"dateAdded",date.toString(),"reviewMode","pattern","scoringEnabled",false,"reviews",reviews));
   records.put(obj("id",id,"subject",sub,"title",name,"patterns",patterns,"rounds",obj(),"progress",obj("objective","미진입","advanced","미진입")));
 }
 static final class Round{
   JSONObject l,r,f;
   Round(JSONObject l,JSONObject r,JSONObject f){this.l=l;this.r=r;this.f=f;}
   boolean done(){return r.optBoolean("isCompleted")||r.optBoolean("isSkipped");}
   int day(){return r.optInt("dayOffset");}
   String sub(){return l.optString("subject");}
   String title(){return sub()+" "+l.optString("title");}
   String key(){return l.optString("id")+":"+r.optString("id");}
   LocalDate date(){return LocalDate.parse(r.optString("targetDate"));}
   JSONObject at(int day,boolean make){
    if(f==null)return null;
    for(JSONObject x:list(l.optJSONArray("reviews")))if(x.optInt("dayOffset")==day){
     JSONObject rounds=make?child(f,"rounds"):f.optJSONObject("rounds");if(rounds==null)return null;
     String k=x.optString("id");JSONObject a=rounds.optJSONObject(k);
     if(a==null&&make){int ms=sub().equals(FIN)?0:60000*(day==1?60:day==4?120:day==7?60:day==14?45:30);a=obj("day",day,"marks",obj(),"binder",false,"completedAt",null,"timer",obj("status","idle","targetMs",ms,"left",ms,"spent",0,"since",null,"until",null));set(rounds,k,a);}
     return a;
    }return null;
   }
   LocalDate scheduled(){try{return LocalDate.parse(r.getString("scheduledDate"));}catch(Exception e){return date();}}
   void finish(boolean yes){String stamp=yes?now():null;set(r,"isCompleted",yes);set(r,"completedAt",stamp);set(r,"completedDate",yes?LocalDate.now().toString():null);
   if(!r.has("scheduledDate"))set(r,"scheduledDate",date().toString());
   long delay=yes?Math.max(0,LocalDate.now().toEpochDay()-scheduled().toEpochDay()):0;set(r,"delayedDays",delay);set(r,"isDelayed",delay>0);if(f!=null){JSONObject a=at(day(),true);set(a,"completedAt",stamp);set(child(a,"timer"),"status",yes?"finished":"idle");}}
 }
 List<Round> range(LocalDate from,LocalDate to){
   // Review dates are validated ISO local dates on import. Build the
   // course index once per query, as registrations are editable in place.
   String lo=from==null?null:from.toString(),hi=to.toString();
   boolean standard=hi.length()==10&&(lo==null||lo.length()==10);
   Map<String,JSONObject> byId=new HashMap<>();
   for(JSONObject item:list(records))byId.putIfAbsent(item.optString("id"),item);
   List<Round> out=new ArrayList<>();
   for(JSONObject l:list(lectures)){
    JSONArray rows=l.optJSONArray("reviews");if(rows==null)continue;
    JSONObject record=byId.get(l.optString("id"));
    for(int i=0;i<rows.length();i++){
     JSONObject r=rows.optJSONObject(i);if(r==null)continue;String date=r.optString("targetDate");
     if(standard&&date.length()==10){
      if((lo!=null&&date.compareTo(lo)<0)||date.compareTo(hi)>0)continue;
     }else{
      LocalDate d=LocalDate.parse(date);
      if((from!=null&&d.isBefore(from))||d.isAfter(to))continue;
     }
     out.add(new Round(l,r,record));
    }
   }
   out.sort(Comparator.comparing(a->a.r.optString("targetDate")));return out;
 }
 static class Q{
   int n,page,i,first;String code,pid;final int questionCount;
   Q(JSONObject p,int e,int pg,String c,int d){n=num(p);pid=p.optString("id");questionCount=p.optInt("questionCount",2);page=pg;i=e;code=c;first=d;}
   boolean obj(){return i<0;}
   String text(){return obj()?code:"예제 "+(i+1);}
   String key(Round a,int d){return a.l.optString("id")+"."+n+"."+d+"."+code;}
 }
 String extra(Round a,Q q,int d){return a.key().split(":")[0]+".extra."+q.pid+"."+q.i+"."+d;}
 String grade(Round a,Q q,int d){
   if(!q.obj()&&q.i>=q.questionCount)return marks.optString(extra(a,q,d),"");
   if(q.obj())return marks.optString(q.key(a,d),"");
   JSONObject r=a.at(d,false);if(r==null||r.optJSONObject("marks")==null)return "";
   JSONArray m=r.optJSONObject("marks").optJSONArray(q.pid);
   return m==null||m.isNull(q.i)?"":m.optString(q.i,"");
 }
 void mark(Round a,Q q,String m)throws Exception{
   if(a.done())return;
   if(q.obj()){
    set(marks,q.key(a,a.day()),m);
    if(a.day()==4||a.day()==7){
      boolean done=true;
      for(Q z:queue(a))if(z.obj()&&z.pid.equals(q.pid)){
        String g=grade(a,z,a.day());if(pending(g)){done=false;break;}
      }
      JSONObject round=a.at(a.day(),true);
      if(done||round.optBoolean("orbitChecked_"+q.pid)){
       set(child(round,"objectiveChecks"),q.pid,done);set(round,"orbitChecked_"+q.pid,true);
       if(done)set(find(a.f.optJSONArray("patterns"),q.pid),"objectivePassed",true);
      }
    }
    return;
   }
   if(q.i>=q.questionCount){set(marks,extra(a,q,a.day()),m);return;}
   JSONArray ar=arr(child(a.at(a.day(),true),"marks"),q.pid);while(ar.length()<q.questionCount)ar.put(JSONObject.NULL);ar.put(q.i,m.isEmpty()?JSONObject.NULL:m);
 }
 static boolean pending(String m){return m.isEmpty()||m.equals("—");}
 boolean retry(String m){return "△".equals(m)||"×".equals(m);}
 String lastExample(Round a,Q q){
   for(int i=2;i>=0;i--){String m=grade(a,q,DAYS[i]);if(!pending(m))return m;}
   return "";
 }
 int priority(Round a,Q q){
   // A correction to an earlier round must not replace an already answered Day 30 question.
   if(!pending(grade(a,q,30)))return -1;
   if(retry(grade(a,q,14)))return 0;
   return retry(q.obj()?grade(a,q,q.first):lastExample(a,q))?1:2;
 }
 List<Q> queue(Round a){
   List<Q> qs=new ArrayList<>();int d=a.day();if(a.f==null||cat.optJSONObject(a.sub())==null)return qs;
   for(JSONObject p:list(a.f.optJSONArray("patterns"))){
    if(p.optBoolean("archived"))continue;
    JSONObject c=pattern(a.sub(),num(p));if(c==null)continue;
    JSONArray pages=c.optJSONArray("pages");
    for(int i=0;i<pages.length()-1;i++){
     Q q=new Q(p,i,pages.optInt(i+1),"",0);
     if(d!=14||retry(lastExample(a,q))||!pending(grade(a,q,14)))qs.add(q);
    }
    for(JSONObject o:list(c.optJSONArray("obj"))){
     Q q=new Q(p,-1,o.optInt("page"),o.optString("code"),o.optInt("day"));
     if(d==30||d==q.first||d==14&&(retry(grade(a,q,q.first))||!pending(grade(a,q,14))))qs.add(q);
    }
   }
   if(d==30){
    List<Q> test=new ArrayList<>();
    Map<String,List<Q>> pools=new LinkedHashMap<>();for(Q q:qs)pools.computeIfAbsent(q.pid,k->new ArrayList<>()).add(q);
    for(List<Q> pool:pools.values()){
     Collections.shuffle(pool,new Random((a.key()+pool.get(0).pid).hashCode()));
     Q best=null;int rank=Integer.MAX_VALUE;
     for(Q q:pool){int value=priority(a,q);if(value<rank){best=q;rank=value;}}
     test.add(best);
    }return test;
   }
   return qs;
 }
}

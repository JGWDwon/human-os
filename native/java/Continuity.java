package kr.humanos.study.orbit36;
import java.time.*;
import java.util.*;
import java.text.Normalizer;
import org.json.*;
import static kr.humanos.study.orbit36.Data.*;

final class Continuity {
 final Data d;
 Continuity(Data data){d=data;}
 int used(YearMonth month,boolean urgent){
  int n=0;for(JSONObject v:list(d.vacations)){
   if(!v.optBoolean("countsTowardQuota",true)||urgent&&!v.optBoolean("isEmergency"))continue;
   LocalDate a=LocalDate.parse(v.optString("startDate",v.optString("date"))),b=LocalDate.parse(v.optString("endDate",a.toString()));
   n+=Math.max(0L,Math.min(b.toEpochDay(),month.atEndOfMonth().toEpochDay())-Math.max(a.toEpochDay(),month.atDay(1).toEpochDay())+1);
  }return n;
 }
 JSONObject plan(LocalDate a,LocalDate b,int kind,LocalDateTime time){
  if(a.isAfter(b)||b.toEpochDay()-a.toEpochDay()>7)throw new IllegalArgumentException("휴가 기간을 확인하세요.");
  if(kind==0&&!time.isBefore(a.minusDays(1).atTime(22,0)))throw new IllegalArgumentException("사전 예약은 전날 22시 전까지 가능해요.");
  if(kind!=0&&(!a.equals(time.toLocalDate())||!a.equals(b)))throw new IllegalArgumentException("당일 하루만 가능해요.");
  if(kind==1&&used(YearMonth.from(a),true)>=2)throw new IllegalArgumentException("이번 달 긴급휴가 2회를 모두 사용했어요.");
  Map<YearMonth,Integer> count=new HashMap<>();
  for(LocalDate t=a;!t.isAfter(b);t=t.plusDays(1)){
    YearMonth m=YearMonth.from(t);
    if(d.holiday(t))throw new IllegalArgumentException("이미 휴가인 날짜가 있어요.");
    if(kind!=2&&count.merge(m,1,Integer::sum)+used(m,false)>4)throw new IllegalArgumentException(m+" 휴가가 월 4일을 넘어요.");
  }
  int days=(int)(b.toEpochDay()-a.toEpochDay()+1);
  JSONArray changes=new JSONArray();
  for(Round r:d.range(a,LocalDate.MAX))if(!r.done())
   changes.put(obj("lectureId",r.l.optString("id"),"reviewId",r.r.optString("id"),"from",r.date().toString(),"to",d.adjust(r.date().plusDays(days)).toString()));
  return obj("id","vac_"+uid(),"date",a.toString(),"startDate",a.toString(),"endDate",b.toString(),"days",days,"reviewMoves",changes,"isEmergency",kind==1,"countsTowardQuota",kind!=2,"appliedAt",now(),"reservedAt",now(),"reason",kind==2?"병가":kind==1?"당일 긴급휴가":"사전 예약");
 }
 int apply(JSONObject v,boolean cancel){
  if(!v.has("reviewMoves"))throw new IllegalArgumentException("이전 버전의 이동 내역이 없어 자동 취소할 수 없어요.");
  int n=0;String from=cancel?"to":"from",to=cancel?"from":"to";
  if(cancel){for(int i=0;i<d.vacations.length();i++)if(d.vacations.opt(i)==v){d.vacations.remove(i);break;}}
  else d.vacations.put(v);
  for(JSONObject change:list(v.optJSONArray("reviewMoves"))){
   JSONObject l=find(d.lectures,change.optString("lectureId"));if(l==null)continue;
   JSONObject r=find(l.optJSONArray("reviews"),change.optString("reviewId"));
   if(r==null||r.optBoolean("isCompleted")||r.optBoolean("isSkipped")||!r.optString("targetDate").equals(change.optString(from)))continue;
   set(r,"targetDate",d.adjust(LocalDate.parse(change.optString(to))).toString());n++;
  }
  set(d.root,"vacations",d.vacations.toString());return n;
 }
 static String food(String s){String[] a=Normalizer.normalize(s,Normalizer.Form.NFKC).replaceAll("\\s","").toLowerCase(Locale.ROOT).split(",");Arrays.sort(a);return String.join(",",a);}
 String[] menus(){ArrayList<String> m=new ArrayList<>(Arrays.asList(foods));JSONArray ar=d.root.optJSONArray("orbitMealPresets");for(int i=0;ar!=null&&i<ar.length();i++)m.add(ar.optString(i));return m.toArray(new String[0]);}
 boolean known(String s){for(String x:menus())if(food(x).equals(s))return true;return false;}
 static String[] foods={"닭가슴살,계란찜,아몬드","닭가슴살,알리오올리오"};
 static long minute(LocalDate day,String time){return day.toEpochDay()*1440+LocalTime.parse(time).toSecondOfDay()/60;}
 static final class Span{long a,b;String subject,type,id;}
 String study(LocalDateTime time,int limit,int gap){
  LocalDate day=time.toLocalDate();long now=minute(day,time.toLocalTime().toString());
  List<Span> spans=new ArrayList<>();
  for(LocalDate t:new LocalDate[]{day.minusDays(1),day}){
   JSONObject p=d.pomo.optJSONObject(t.toString());if(p==null)continue;
   for(JSONObject r:list(p.optJSONArray("timestamps")))try{
    Span z=new Span();z.b=minute(t,r.getString("endTime"));if(r.optString("startTime").compareTo(r.getString("endTime"))>0)z.b+=1440;
    z.a=z.b-r.getInt("minutes");if(z.b>now||z.a>=z.b)continue;
    z.type=r.optString("activityType");z.subject=r.optString("subject","");z.id=r.optString("focusSegmentId",z.subject+z.a);spans.add(z);
   }catch(Exception ignored){}
  }
  spans.sort((x,y)->Long.compare(y.b,x.b));long start=now,mins=0;String who=null,id=null;
  for(Span z:spans){
   if(who==null){if(z.b<day.toEpochDay()*1440||now-z.b>10)return null;who=z.subject;}
   if(start-z.b>=gap||!who.equals(z.subject)||!"review".equals(z.type))break;
   if(who.isEmpty())return null;mins+=Math.max(0,Math.min(start,z.b)-z.a);start=Math.min(start,z.a);id=z.id;
  }
  return mins>=limit?id:null;
 }
 static String name(String rule){switch(rule){case "sleep":return "수면 부족";case "wake":return "기상 지연";case "meal":return "등록 식단 외 식사";default:return "같은 과목 연속 복습";}}
 JSONObject detect(LocalDateTime time,String source,JSONObject cfg){
  if(!cfg.optBoolean("enabled",true))return null;
  LocalDate day=time.toLocalDate();String date=day.toString();long minute=minute(day,time.toLocalTime().toString());
  JSONObject log=d.logs.optJSONObject(date),items=obj();
  if("sleep".equals(source)&&log!=null)try{
   long wake=minute(day,log.getString("wakeTime"));if(wake<=minute&&date.equals(log.optString("wakeDate",date))){
    if(wake>minute(day,cfg.optString("wakeLimit","09:00")))set(items,"wake",new JSONArray().put("wake").put(date).put(log.getString("wakeTime")).toString());
    long bed=minute(LocalDate.parse(log.getString("bedDate")),log.getString("bedTime"));
    if(wake>bed&&wake-bed<cfg.optInt("sleepMin",420))set(items,"sleep",new JSONArray().put("sleep").put(date).put(bed).put(wake).toString());
   }
  }catch(Exception ignored){}
  if("meal".equals(source))try{
   List<JSONObject> meals=list(new JSONObject(d.root.getString("meals")).optJSONArray(date));JSONObject m=meals.get(meals.size()-1);String menu=food(m.optString("menu",""));
   if(!menu.isEmpty()&&!known(menu)&&minute(day,m.getString("endTime"))<=minute)set(items,"meal",new JSONArray().put("meal").put(date).put(m.getString("id")).toString());
  }catch(Exception ignored){}
  if("study".equals(source)){String key=study(time,cfg.optInt("studyMin",180),cfg.optInt("gapMin",120));if(key!=null)set(items,"study",new JSONArray().put("study").put(key).toString());}
  JSONArray matches=new JSONArray();Set<String> seen=new HashSet<>();
  JSONObject support=d.root.optJSONObject("recoverySupport");
  if(support!=null)for(JSONObject e:list(support.optJSONArray("events")))for(JSONObject i:list(e.optJSONArray("items")))seen.add(i.optString("key"));
  for(String rule:new String[]{"wake","sleep","study","meal"})if(cfg.optBoolean(rule,true)&&items.has(rule)&&!seen.contains(items.optString(rule))){
    JSONObject i=obj("rule",rule,"key",items.optString(rule));if(rule.equals("study"))set(i,"studyScope","review-only");matches.put(i);
  }
  return matches.length()==0?null:event(time,matches,null);
 }
 JSONObject event(LocalDateTime time,JSONArray matches,String guide){
  JSONObject support=child(d.root,"recoverySupport");
  if(!support.has("model")){
   set(support,"schemaVersion",1);set(support,"model",obj("expectedPercent",70,"expectedByGuide",obj(),"dailyDeclinePercent",10,"resetBaselinePercent",90,"resetAfterDays",2));
   set(support,"automaticRules",obj("wake",name("wake"),"meal",name("meal"),"study",name("study"),"sleep",name("sleep")));
   set(support,"analysisNote","예상선은 가정값이며 실제 공부시간과 구분합니다.");
  }
  JSONArray events=arr(support,"events");while(events.length()>=120)events.remove(0);
  LocalDate date=time.toLocalDate();String clock=time.toLocalTime().toString().substring(0,5);
  JSONObject e=obj("date",date.toString(),"localTime",clock,"minute",minute(date,clock),"manual",guide!=null,"opened",guide!=null,"items",matches,"manualEntries",guide==null?new JSONArray():new JSONArray().put(obj("guide",guide)));
  events.put(e);timeline(date);return e;
 }
 void timeline(LocalDate today){
  JSONObject support=d.root.optJSONObject("recoverySupport");if(support==null)return;
  JSONObject model=support.optJSONObject("model");if(model==null)return;
  Map<String,Integer> days=new HashMap<>();Set<String> opened=new HashSet<>();
  for(JSONObject e:list(support.optJSONArray("events"))){
   String date=e.optString("date");int val=model.optInt("expectedPercent",70),min=100;JSONObject ratios=model.optJSONObject("expectedByGuide");
   List<JSONObject> choices=list(e.optJSONArray("items"));choices.addAll(list(e.optJSONArray("manualEntries")));
   for(JSONObject c:choices)min=Math.min(min,ratios==null?val:ratios.optInt(c.optString("guide",c.optString("rule")),val));
   days.merge(date,choices.isEmpty()?val:min,Math::min);if(e.optBoolean("manual")||e.optBoolean("opened"))opened.add(date);
  }
  JSONArray result=new JSONArray();int base=0,recovered=0;double estimate=-1;boolean used=false;
  for(LocalDate date=today.minusDays(29);!date.isAfter(today);date=date.plusDays(1)){
   String key=date.toString();boolean variable=days.containsKey(key),recorded=d.pomo.optJSONObject(key)!=null,reset=false;int actual=d.total(date);
   used|=opened.contains(key);int percent=days.getOrDefault(key,100-model.optInt("dailyDeclinePercent",10));
   if(estimate<0&&variable){for(int i=1;i<=30;i++){LocalDate prev=date.minusDays(i);if(!days.containsKey(prev.toString())&&d.total(prev)>0){base=d.total(prev);estimate=base*percent/100.;recovered=0;break;}}}
   else if(estimate>=0){recovered=!variable&&recorded&&actual*100>=base*90?recovered+1:0;reset=recovered==2;estimate=reset?-1:estimate*percent/100;}
   if(recorded||variable||estimate>=0)result.put(obj("date",key,"kind",variable?"variable":recorded?"normal":"missing","actualMinutes",recorded?actual:null,"estimatedWithoutRecoveryMinutes",estimate<0?null:Math.round(estimate),"afterRecoveryUse",used,"forecastReset",reset,"ongoing",date.equals(today)));
  }
  set(support,"dailyComparison",result);
 }
}

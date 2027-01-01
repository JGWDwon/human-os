package kr.humanos.study.orbit36;

import android.app.AlertDialog;
import android.view.*;
import android.widget.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.json.*;
import static kr.humanos.study.orbit36.Study.*;
import static kr.humanos.study.orbit36.Data.list;

// Resolve each side of midnight against that day's plan. A repeated entry
// (e.g. the weekday lunch boundary) isn't a change in activity.
final class Agenda {
 static final DateTimeFormatter HHMM=DateTimeFormatter.ofPattern("HH:mm",Locale.US);
 static final class Slot{
  final LocalDateTime at;final String title;
  Slot(LocalDateTime at,String title){this.at=at;this.title=title;}
  String time(){return at.format(HHMM);}
 }
 static final class Plan{
  final List<Slot> rows=new ArrayList<>(); int active;
  Plan(JSONObject all,LocalDateTime now){
   LocalDate day=now.toLocalDate();
   TreeMap<String,JSONArray> versions=new TreeMap<>();
   for(Iterator<String> it=all.keys();it.hasNext();){String key=it.next();versions.put(key,all.optJSONArray(key));}
   for(int offset=-1;offset<=1;offset++){
    LocalDate d=day.plusDays(offset);
    String key=versions.floorKey(d.toString());
    String type=d.getDayOfWeek().getValue()>5?"weekendPlan":"weekdayPlan";
    for(JSONObject row:list(versions.get(key==null?versions.firstKey():key))){
     LocalDateTime at=d.atTime(LocalTime.parse(row.optString("start")));
     String title=row.optString(type);
     if(!rows.isEmpty()&&title.equals(rows.get(rows.size()-1).title))continue;
     if(!at.isAfter(now))active=rows.size();
     rows.add(new Slot(at,title));
    }
   }
  }
  Slot current(){return rows.get(active);}
  Slot next(){return rows.get(active+1);}
 }
 final Study s;final TextView nowAt,nextAt,nowName,nextName;
 final LinearLayout strip;LocalDateTime last;Plan plan;JSONObject source;
 Agenda(Study host,LinearLayout box){
  s=host;
  try{source=new JSONObject(Study.read(s.getAssets().open("routine.json")));}catch(Exception ignored){}
  LinearLayout outer=s.row(box);s.pad(outer,s.compact?0:12,0);
  strip=s.fill(outer,s.line(H),1);s.pad(strip,s.compact?12:19,10);
  strip.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x337edee1),s.shape(0x94151e28,14),s.shape(s.white,14)));
  LinearLayout now=s.fill(strip,s.line(V),.91f);
  int nameSize=s.getResources().getConfiguration().screenWidthDp<1190?18:21;
  nowAt=s.label(now,"",16,s.lav);nowAt.setTypeface(s.faceFont,1);
  s.gap(now,5);nowName=s.label(now,"",nameSize,s.white);
  s.gap(strip,9);s.add(strip,new View(s),1,41).setBackgroundColor(0x465f8197);s.gap(strip,s.compact?12:23);
  LinearLayout after=s.fill(strip,s.line(V),1.12f);
  nextAt=s.label(after,"",16,0xffbbcedd);nextAt.setTypeface(s.faceFont,1);
  s.gap(after,5);nextName=s.label(after,"",nameSize,s.white);
  for(TextView v:new TextView[]{nowName,nextName})v.setBreakStrategy(android.text.Layout.BREAK_STRATEGY_BALANCED);
  for(TextView v:new TextView[]{nowAt,nextAt})v.setFontFeatureSettings("tnum");
  strip.setTooltipText("하루 시간표 열기");strip.setOnClickListener(v->show());
  update(LocalDateTime.now());
 }
 void update(LocalDateTime instant){
  LocalDateTime minute=instant.withSecond(0).withNano(0);
  if(minute.equals(last))return;
  last=minute;
  if(source==null){strip.setVisibility(View.GONE);return;}
  plan=new Plan(source,minute);
  Slot n=plan.current(),f=plan.next();
  String when=minute.toLocalDate().equals(f.at.toLocalDate())?"다음":"내일";
  nowAt.setText("지금   "+n.time()+"부터");nowName.setText(n.title);
  nextAt.setText(when+"   "+f.time());nextName.setText(f.title);
  strip.setContentDescription("하루 시간표 · 지금 "+n.title+" · "+when+" "+f.time()+" "+f.title);
 }
 void show(){
  update(LocalDateTime.now());
  LinearLayout box=s.panel(),head=s.row(box);
  s.fill(head,s.text("하루 시간표",22,s.white,true),1);
  AlertDialog dialog=s.popup(box,520);
  s.button(head,"닫기",0,dialog::dismiss).setTextColor(s.lav);
  s.label(box,last.format(DateTimeFormatter.ofPattern("M월 d일 EEEE",Locale.KOREAN)),16,s.mut);s.gap(box,12);
  LinearLayout focus=null;
  for(int j=0;j<plan.rows.size();j++){
   Slot slot=plan.rows.get(j);boolean current=j==plan.active;
   if(!slot.at.toLocalDate().equals(last.toLocalDate())&&!current&&j!=plan.active+1)continue;
   LinearLayout row=s.row(box);row.setMinimumHeight(s.dp(48));s.pad(row,12,7);
   if(current){focus=row;row.setBackground(s.shape(s.light()?0xffd9eeef:0xff243943,9));}
   String prefix=slot.at.toLocalDate().isAfter(last.toLocalDate())?"내일 ":slot.at.toLocalDate().isBefore(last.toLocalDate())?"어제 ":"";
   s.add(row,s.text(prefix+slot.time(),16,current?s.lav:s.mut,true),s.compact?90:110,W);
   s.fill(row,s.text(slot.title,17,s.white,current),1);
   if(current||j==plan.active+1)s.add(row,s.text(current?"지금":"다음",16,current?s.lav:s.mut,true),W,W);
  }
  if(focus!=null){View item=focus;box.post(()->{if(box.getParent() instanceof ScrollView)((ScrollView)box.getParent()).scrollTo(0,Math.max(0,item.getTop()-s.dp(165)));});}
 }
}

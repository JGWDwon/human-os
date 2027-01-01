package kr.humanos.study.orbit36;
import android.app.*;
import android.os.*;
import android.content.*;
import android.content.res.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.graphics.pdf.PdfRenderer;
import android.view.*;
import android.widget.*;
import android.text.*;
import android.net.Uri;
import android.util.AtomicFile;
import android.database.Cursor;
import android.provider.OpenableColumns;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.io.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.*;
import java.nio.charset.StandardCharsets;
import org.json.*;
import static kr.humanos.study.orbit36.Data.*;
import static android.view.ViewGroup.LayoutParams.*;

public class Study extends Activity {
 int bg=0xff101316,card=0xff191e22,soft=0xff283137,white=0xfff6f6ff,mut=0xffbbc4ce,lav=0xff9bdfe5,blue=0xff93cafc,sun=0xffffc08d,mint=0xff8ae1c2;
 static final int H=0,V=1,F=-1,W=-2;
 Data data;JSONObject map,guide;SharedPreferences prefs;
 FrameLayout frame;LinearLayout body;Handler handler=new Handler(Looper.getMainLooper());ExecutorService io=Executors.newSingleThreadExecutor();
 String screen="home",sub=FIN,kind="lecture",pickKey="",timerKey="",timerSub="",timerType="",timerId="";
 Round chosen,review;LocalDate week,month;int duration=30;long start,end;
 TextView clock;boolean compact,importing;volatile boolean dead;volatile int epoch;AlertDialog spinner;Runnable cancel;
 LocalDate today(){return LocalDate.now();}
 int dp(float d){return Math.round(d*getResources().getDisplayMetrics().density);}
 LinearLayout.LayoutParams lp(int w,int h,float weight){return new LinearLayout.LayoutParams(w<0?w:dp(w),h<0?h:dp(h),weight);}
 <T extends View>T add(LinearLayout l,T v,int w,int h){l.addView(v,lp(w,h,0));return v;}
 <T extends View>T fill(LinearLayout l,T v,float n){l.addView(v,l.getOrientation()==H?lp(0,F,n):lp(F,0,n));return v;}
 void gap(LinearLayout l,int n){add(l,new Space(this),n,n);}
 void pad(View v,int h,int dy){v.setPadding(dp(h),dp(dy),dp(h),dp(dy));}
 LinearLayout line(int d){LinearLayout l=new LinearLayout(this);l.setOrientation(d);l.setGravity(d==H?Gravity.CENTER_VERTICAL:Gravity.START);return l;}
 GradientDrawable shape(int color,int radius){GradientDrawable g=new GradientDrawable();g.setColor(color);g.setCornerRadius(dp(radius));return g;}
 LinearLayout panel(){LinearLayout l=line(V);pad(l,compact?13:24,compact?13:20);l.setBackground(shape(card,16));return l;}
 TextView text(String name,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(name);t.setTextSize(size);t.setTextColor(color);t.setGravity(Gravity.CENTER_VERTICAL);t.setIncludeFontPadding(false);t.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));return t;}
 TextView label(LinearLayout l,String s,int z,int c){return add(l,text(s,z,c,z>=18),F,W);}
 TextView btn(String s,int color,Runnable action){TextView t=text(s,compact?14:16,color==lav||color==sun||color==mint?bg:white,true);t.setGravity(Gravity.CENTER);t.setMinWidth(dp(46));t.setMinHeight(dp(48));t.setMaxLines(2);t.setEllipsize(TextUtils.TruncateAt.END);pad(t,compact?8:14,7);t.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x448e9ce9),shape(color,11),null));t.setOnClickListener(v->{
   if(color==lav||s.equals("풀이 지우기")||s.equals("풀이 복구")||"○△×—".contains(s))v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
   action.run();
  });return t;}
 TextView button(LinearLayout l,String s,int c,Runnable r){return add(l,btn(s,c,r),l.getOrientation()==V?F:W,W);}
 void grow(LinearLayout l){fill(l,new Space(this),1);}
 LinearLayout row(LinearLayout l){return add(l,line(H),F,W);}
 LinearLayout rail(LinearLayout l){HorizontalScrollView sv=add(l,new HorizontalScrollView(this),F,W);sv.setHorizontalScrollBarEnabled(false);LinearLayout r=line(H);sv.addView(r);return r;}
 LinearLayout scroll(LinearLayout l){ScrollView sv=fill(l,new ScrollView(this),1);LinearLayout col=line(V);sv.addView(col);sv.setFillViewport(true);return col;}
 void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 AlertDialog popup(LinearLayout box,int width){
  ScrollView sc=new ScrollView(this);sc.addView(box);sc.setVerticalScrollBarEnabled(true);
  AlertDialog dlg=new AlertDialog.Builder(this).setView(sc).create();
  dlg.show();Window win=dlg.getWindow();win.setBackgroundDrawable(shape(card,20));win.setDimAmount(.62f);
  win.setLayout(Math.min(dp(width),getResources().getDisplayMetrics().widthPixels-dp(30)),W);return dlg;
 }
 void ask(String title,String msg,String ok,Runnable r){
  LinearLayout box=panel();label(box,title,22,white);gap(box,14);
  label(box,msg,17,mut).setLineSpacing(dp(4),1);gap(box,24);LinearLayout foot=row(box);
  AlertDialog dlg=popup(box,492);
  fill(foot,btn("취소",soft,dlg::dismiss),1);gap(foot,10);
  fill(foot,btn(ok,lav,()->{dlg.dismiss();r.run();}),1.55f);
 }
 void menu(String title,String[] options,java.util.function.IntConsumer fn){
  LinearLayout box=panel(),head=row(box);fill(head,text(title,22,white,true),1);
  AlertDialog dlg=popup(box,510);
  button(head,"×",0,dlg::dismiss).setContentDescription("닫기");gap(box,12);
  for(int i=0;i<options.length;i++){int pos=i;setting(box,options[i],"",()->{dlg.dismiss();fn.accept(pos);});}
 }
 void setting(LinearLayout group,String name,String detail,Runnable action){
  LinearLayout l=add(group,line(H),F,W);l.setMinimumHeight(dp(53));pad(l,4,12);
  LinearLayout words=line(V);l.addView(words,lp(0,W,1));
  TextView title=label(words,name,17,white);title.setTypeface(Typeface.create("sans-serif-medium",0));
  if(!detail.isEmpty()){gap(words,5);label(words,detail,15,mut).setLineSpacing(dp(2),1);}
  add(l,text("›",25,lav,false),26,W).setGravity(Gravity.CENTER);
  l.setOnClickListener(v->action.run());l.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x407cbdc8),shape(0,10),shape(white,10)));
  add(group,new View(this),F,1).setBackgroundColor(soft);
 }
 final Updates updates=new Updates(this);
 void icon(LinearLayout nav,String type,String hint,boolean active,Runnable run){
  int color=active?lav:mut;
  View glyph=new View(this){
   protected void onDraw(Canvas c){
    super.onDraw(c);c.save();c.translate(getWidth()/2f,getHeight()/2f);float d=getResources().getDisplayMetrics().density;c.scale(d,d);
    Paint p=new Paint(3);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1.9f);p.setStrokeCap(Paint.Cap.ROUND);p.setColor(color);
    if(type.equals("gear")){
     p.setStrokeWidth(2.4f);c.drawCircle(0,0,8.2f,p);c.drawCircle(0,0,3.1f,p);
     for(int i=0;i<8;i++){c.drawLine(0,-9,0,-11,p);c.rotate(45);}
    }else if(type.equals("sun")){
     c.drawCircle(0,0,5,p);for(int i=0;i<8;i++){c.drawLine(0,-8,0,-11,p);c.rotate(45);}
    }else if(type.equals("moon")){
     Path path=new Path();path.addCircle(0,0,10,Path.Direction.CW);Path cut=new Path();cut.addCircle(5,-5,9,Path.Direction.CW);path.op(cut,Path.Op.DIFFERENCE);c.drawPath(path,p);
    }else{c.drawArc(-9,-9,9,9,-34,290,false,p);c.drawLine(7,-5,7,-11,p);c.drawLine(7,-5,1,-5,p);}
    c.restore();
   }
  };
  add(nav,glyph,48,48);glyph.setTooltipText(hint);glyph.setContentDescription(hint);glyph.setOnClickListener(v->run.run());
  glyph.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x417bcbd9),shape(active?soft:0,24),shape(white,24)));
 }
 void changeTheme(){
  set(data.root,"theme",light()?"dark":"light");save();redrawPage();
 }
 File file(String s){return new File(getFilesDir(),s);}
 static String read(InputStream in)throws IOException{try(InputStream f=in;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[32768];int n;while((n=f.read(b))!=-1){if(out.size()+n>64000000)throw new IOException("파일 용량을 확인하세요");out.write(b,0,n);}return out.toString("UTF-8");}}
 JSONObject local(String name)throws Exception{AtomicFile af=new AtomicFile(file(name));return af.getBaseFile().exists()?new JSONObject(read(af.openRead())):obj();}
 static void write(File file,String json)throws Exception{AtomicFile a=new AtomicFile(file);FileOutputStream o=a.startWrite();try{o.write(json.getBytes(StandardCharsets.UTF_8));a.finishWrite(o);}catch(Exception e){a.failWrite(o);throw e;}}
 void save(){try{JSONObject ctx=data.root.optJSONObject("analysisContext");if(ctx!=null){JSONObject prev=ctx.optJSONObject("appUsage");if(prev!=null&&!prev.optString("revision").equals(guide.optString("revision"))&&!ctx.has("orbitPriorGuide"))set(ctx,"orbitPriorGuide",prev);set(ctx,"appUsage",guide);}write(file("study"),data.pack());}catch(Exception e){toast("저장 실패 · 저장 공간을 확인하고 백업하세요.");}}
 public void onCreate(Bundle state){
  super.onCreate(state);File[] oldCache=getCacheDir().listFiles();if(oldCache!=null)for(File f:oldCache)if(f.getName().matches("[a-f0-9]{32}[.](png|json)")&&System.currentTimeMillis()-f.lastModified()>3600000L)f.delete();frame=new FrameLayout(this);frame.setBackgroundColor(bg);
  if(Build.VERSION.SDK_INT>=35)frame.setOnApplyWindowInsetsListener((v,i)->{Insets a=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());v.setPadding(a.left,a.top,a.right,a.bottom);return i;});
  setContentView(frame);
  File[] cached=getCacheDir().listFiles();if(cached!=null)for(File f:cached)if(f.getName().matches("[a-f0-9]{32}[.]apk")&&System.currentTimeMillis()-f.lastModified()>3600000L)f.delete();
  prefs=getSharedPreferences("orbit",0);
  try{map=new JSONObject(read(getAssets().open("map.json")));guide=new JSONObject(read(getAssets().open("guide.json")));data=new Data(local("study"),map,guide,obj());}
  catch(Exception e){frame.addView(text("저장 자료를 읽을 수 없어요. 원본을 보호하기 위해 기록을 중단했어요.",18,white,true));return;}
  start=prefs.getLong("start",0);end=prefs.getLong("end",0);timerType=prefs.getString("type","");timerId=prefs.getString("id","");timerSub=prefs.getString("sub","");timerKey=prefs.getString("round","");
  if(end>0){sub=timerSub;kind=timerType;}else sub=data.root.optString("selectedSubject",FIN);if(sub.equals("null")||sub.trim().isEmpty())sub=FIN;
  duration=prefs.getInt("duration",30);month=today().withDayOfMonth(1);thisWeek();if(!Continuation.resume(this))home();handler.post(tick);if(prefs.getBoolean("guideReminder",false))ThoughtAlarm.update(this);if(ThoughtAlarm.ACTION.equals(getIntent().getAction()))thought();
 }
 void thisWeek(){selected=today();week=today().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));}
 boolean light(){return "light".equals(data.root.optString("theme"));}
 void palette(boolean day){
  bg=day?0xffeff2f4:0xff101316;card=day?0xffffffff:0xff191e22;soft=day?0xffdce6eb:0xff283137;white=day?0xff162831:0xfff6f6ff;mut=day?0xff425569:0xffbbc4ce;lav=day?0xff145d56:0xff9bdfe5;blue=day?0xff2a5991:0xff93cafc;sun=day?0xff9e5018:0xffffc08d;mint=day?0xff206750:0xff8ae1c2;
 }
 int restoringPage;
 void base(String where){
  if(screen.equals("reader")&&paper!=null&&!paper.flush()){
   if(!paper.flush())toast("필기를 저장하지 못했어요. 저장 공간을 확인하세요.");
  }
  if(!where.equals("reader")){restoringPage=0;prefs.edit().remove("openBook").apply();}
  boolean animate=!screen.equals(where)&&!where.equals("reader")&&frame.getChildCount()>0;
  palette(light()&&!where.equals("reader"));frame.setBackgroundColor(bg);
  epoch++;screen=where;clock=null;compact=getResources().getConfiguration().screenWidthDp<980;
  frame.removeAllViews();body=line(V);frame.addView(body);
  if(animate&&android.animation.ValueAnimator.areAnimatorsEnabled()){
   body.setAlpha(.92f);body.setTranslationY(dp(5));body.animate().alpha(1f).translationY(0).setDuration(145).start();
  }
  if(where.equals("reader"))return;fullscreen=false;frame.setSystemUiVisibility(0);
  pad(body,compact?10:25,compact?6:14);LinearLayout nav=compact?rail(body):row(body);
  if(!compact){
   ImageView brand=add(nav,new ImageView(this),48,48);brand.setImageResource(getResources().getIdentifier("emblem","drawable",Study.class.getPackage().getName()));brand.setClipToOutline(true);brand.setBackground(shape(0xff061123,24));brand.setOutlineProvider(ViewOutlineProvider.BACKGROUND);brand.setContentDescription("Human OS");brand.setOnClickListener(v->home());
   add(nav,text(" Human OS",21,white,true),130,54);grow(nav);
  }
  String[] ids={"home","week","books","report","rest"};
  Runnable[] actions={this::home,this::board,this::shelf,this::report,this::recovery};
  String[] names={"공부방","복습","교재","리포트","회복지원"};
  for(int i=0;i<5;i++){
   boolean on=ids[i].equals(where);TextView t=button(nav,names[i],0,actions[i]);t.setTextColor(on?white:mut);t.setTextSize(compact?15:17);
   if(on){t.setSelected(true);android.graphics.drawable.LayerDrawable bar=new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{shape(lav,1)});bar.setLayerHeight(0,dp(3));bar.setLayerGravity(0,Gravity.BOTTOM|Gravity.FILL_HORIZONTAL);t.setBackground(bar);}
   gap(nav,compact?1:6);
  }
  if(!compact)grow(nav);
  if(end>0&&!where.equals("home"))clock=button(nav,"",soft,this::timerActions);
  else if(!compact&&getResources().getConfiguration().screenWidthDp>1280)button(nav,today().format(DateTimeFormatter.ofPattern("M월 d일 EEEE",Locale.KOREAN)),0,this::home);
  icon(nav,"refresh","앱 업데이트 확인",false,updates::check);
  icon(nav,light()?"moon":"sun",light()?"다크 모드로 전환":"라이트 모드로 전환",false,this::changeTheme);
  icon(nav,"gear","설정",where.equals("setup"),this::settings);
  gap(body,compact?6:14);sync();
 }
 String hm(int m){return m/60+"시간 "+m%60+"분";}
 String ds(LocalDate d){return d.format(DateTimeFormatter.ofPattern("M월 d일",Locale.KOREAN));}
 String mode(String type){return type.equals("review")?"복습·자습":"강의 수강";}
 boolean autoStart;int pendingRead=-1;TextView patternLabel;
 void home(){autoStart=false;pendingRead=-1;
  base("home");LinearLayout wrap=scroll(body),l=add(wrap,line(compact?V:H),F,W);
  int height=Math.max(695,getResources().getConfiguration().screenHeightDp-105);
  LinearLayout left=panel(),right=line(V);int minutes=data.total(today());left.setBackground(beacon=new Scene(this,"home"+(minutes>=420?3:minutes>=240?2:minutes>=120?1:0)));
  if(compact){add(l,left,F,555);gap(l,14);add(l,right,F,W);}else{l.addView(left,lp(0,height,1));gap(l,26);l.addView(right,lp(0,height,.76f));}
  palette(false);LinearLayout tabs=row(left);if(!compact)pad(tabs,8,5);
  for(String ty:new String[]{"lecture","review"}){add(tabs,btn(mode(ty),kind.equals(ty)?lav:0x88111921,()->{if(end>0){timerActions();return;}kind=ty;home();}),W,W);gap(tabs,6);}grow(tabs);
  button(tabs,duration+"분  ▾",0x88111921,()->menu("집중 시간",new String[]{"15분","25분","30분","45분","50분","60분"},i->{duration=new int[]{15,25,30,45,50,60}[i];prefs.edit().putInt("duration",duration).apply();home();}));
  FrameLayout ring=fill(left,new FrameLayout(this),1);
  LinearLayout face=line(V);face.setGravity(Gravity.LEFT|Gravity.CENTER_VERTICAL);pad(face,16,0);ring.addView(face);
  TextView subject=button(face,(sub.equals(FIN)?"재무회계":sub.equals(COST)?"원가관리회계":sub)+"  ▾",0,()->{if(end>0){timerActions();return;}Set<String> subjects=new LinkedHashSet<>();try{JSONArray saved=new JSONArray(data.root.getString("subjects"));for(int x=0;x<saved.length();x++)subjects.add(saved.getString(x));}catch(Exception ignored){}subjects.add(FIN);subjects.add(COST);subjects.add("기타");String[] all=subjects.toArray(new String[0]);menu("공부 과목",all,i->{sub=all[i];set(data.root,"selectedSubject",sub);save();home();});});subject.getLayoutParams().width=W;subject.setTextColor(tint(sub,white));subject.setTextSize(19);
  clock=add(face,text("",compact?65:112,white,false),W,W);clock.setGravity(Gravity.LEFT);clock.setTypeface(Typeface.create("sans-serif-light",Typeface.NORMAL));clock.setLetterSpacing(-.05f);
  if(end>0){
   label(face,mode(timerType)+" 진행 중",18,lav);
   if(!timerKey.isEmpty())for(Round a:data.range(null,LocalDate.of(2199,12,31)))if(a.key().equals(timerKey)){
    gap(face,12);label(face,a.title()+"    ·    Day "+a.day(),20,white);
    for(Q q:data.queue(a))if(data.grade(a,q,a.day()).isEmpty()){label(face,"패턴 "+Data.pad(q.n)+"    /    "+q.text(),17,white);break;}
    break;
   }
  }
  gap(left,8);
  LinearLayout actions=row(left);if(!compact)actions.setPadding(dp(12),0,dp(getResources().getConfiguration().screenWidthDp*.238f),0);else actions.setPadding(0,0,dp(Math.max(0,getResources().getConfiguration().screenWidthDp*0.39f)),0);
  TextView go=fill(actions,btn(prefs.getLong("mealStart",0)>0?"식사 종료":end>0?"이어서 공부하기":kind.equals("lecture")?"▶   강의 시작":"▶   복습 시작",lav,()->{
   if(prefs.getLong("mealStart",0)>0){mealClock();return;}if(end>0){resume();return;}if(kind.equals("review")){todayPick();return;}startFocus("");if(bookSubject()&&has(bookKey(sub,false)))openLast();else{home();if(bookSubject())missing(bookKey(sub,false));}
  }),1);
  go.setTextSize(19);go.setMinHeight(dp(58));go.setBackground(shape(lav,12));
  if(end>0){gap(actions,10);button(actions,"종료",soft,this::timerActions);}
  gap(left,30);
  LinearLayout stats=add(left,line(H),F,78);stats.setBackground(shape(0xc911161e,14));pad(stats,14,4);
  for(String ty:new String[]{"total","lecture","review"}){
   LinearLayout group=fill(stats,line(V),1);group.setGravity(Gravity.CENTER_VERTICAL);
   boolean total=ty.equals("total");label(group,total?"오늘 순공":mode(ty),14,mut);gap(group,5);
   int m=total?minutes:data.minutes(today(),ty);
   label(group,compact?shortTime(m):hm(m),compact?17:20,total?lav:white);
  }
  palette(light());calendar(right);
  LinearLayout plan=compact?add(right,line(V),F,W):fill(right,line(V),1);LinearLayout h=row(plan);
  TextView heading=fill(h,text("오늘의 복습",21,white,true),1);button(h,"전체 보기  →",0,()->{thisWeek();board();}).setTextColor(lav);
  List<Round> due=data.range(today(),today());due.sort(Comparator.comparing(Round::done));
  int completed=0;for(Round a:due)if(a.done()&&!a.r.optBoolean("isSkipped"))completed++;
  heading.setText("오늘의 복습     "+completed+" / "+due.size());
  if(!due.isEmpty()){LinearLayout meter=add(plan,line(H),F,5);for(int i=0;i<due.size();i++){if(i>0)gap(meter,3);fill(meter,new View(this),1).setBackground(shape(i<completed?lav:soft,3));}}

  LinearLayout roster=compact?plan:scroll(plan);if(!compact){ScrollView nested=(ScrollView)roster.getParent();nested.setOnTouchListener((v,e)->{if(e.getActionMasked()==0)v.getParent().requestDisallowInterceptTouchEvent(true);return false;});}int n=0;for(Round a:due){n++;{gap(roster,3);LinearLayout item=add(roster,line(H),F,54);
    TextView dot=add(item,text("●   ",14,a.sub().equals(COST)?sun:lav,true),W,W);
    LinearLayout info=fill(item,line(V),1);info.setGravity(Gravity.CENTER_VERTICAL);label(info,a.title()+(a.f!=null?"강":"")+"     ·     Day "+a.day(),17,white).setTypeface(Typeface.DEFAULT_BOLD);
    gap(info,4);label(info,a.f==null?"일반 복습":a.day()==1?"패턴 예제":a.day()==4?"예제와 짝수 객관식":a.day()==7?"예제와 홀수 객관식":a.day()==14?"오답 다시 풀기":"누적 복습",14,mut);
    String next=a.day()==14?"재풀이 확인":"회차 확인";
    for(Q q:data.queue(a))if(data.grade(a,q,a.day()).isEmpty()){next="P"+Data.pad(q.n)+"  "+q.text();break;}
    add(item,text(a.r.optBoolean("isSkipped")?"건너뜀":a.done()?"✓   완료":next+"   ›",15,a.done()?mint:mut,true),W,W);
    item.setOnClickListener(v->openRound(a));add(roster,new View(this),F,1).setBackgroundColor(soft);}
}
  if(n==0){gap(plan,13);label(plan,"오늘 남은 복습이 없어요.",16,mut);}gap(plan,8);LinearLayout quick=row(plan);fill(quick,btn("✎   오늘의 한 줄",soft,this::jot),1);gap(quick,6);button(quick,prefs.getLong("mealStart",0)>0?"식사 중 · 종료":"생활 기록",soft,this::life);gap(quick,6);button(quick,"생각 정리",0,this::thought);gap(plan,10);routineText=label(plan,"",14,mut);routineText.setOnClickListener(v->showDay(today()));sync();
 }
 String shortTime(int m){return m/60+":"+Data.pad(m%60);}
 void calendar(LinearLayout right){
  LocalDate t=today(),first=month,ws=t.minusDays(t.getDayOfWeek().getValue()%7);
  LinearLayout h=row(right);fill(h,text(first.getYear()+"년 "+first.getMonthValue()+"월",22,white,true),1);
  button(h,"‹",0,()->{month=first.minusMonths(1);home();}).setContentDescription("이전 달");
  button(h,"오늘",0,()->{month=t.withDayOfMonth(1);home();});
  button(h,"›",0,()->{month=first.plusMonths(1);home();}).setContentDescription("다음 달");
  LinearLayout r=add(right,line(H),F,29);
  for(int i=0;i<7;i++)fill(r,text(""+"일월화수목금토".charAt(i),14,i==0?sun:i==6?blue:mut,false),1).setGravity(Gravity.CENTER);
  int offset=first.getDayOfWeek().getValue()%7,rows=(first.lengthOfMonth()+offset+6)/7;
  for(int j=0;j<rows;j++){
   r=add(right,line(H),F,rows==6?48:52);gap(right,3);
   for(int i=0;i<7;i++){
    LocalDate d=first.plusDays(7*j+i-offset);boolean in=d.getMonth()==first.getMonth(),now=d.equals(t),current=!d.isBefore(ws)&&d.isBefore(ws.plusDays(7));
    if(i>0)gap(r,4);if(!in&&!current){grow(r);continue;}
    int m=data.total(d);int tone=now?lav:m==0?card:PaletteBlend.mix(card,lav,.14f+.42f*Math.min(1,m/480f));
    int ink=now?bg:!in?mut:white;
    LinearLayout cell=fill(r,line(V),1);cell.setGravity(Gravity.CENTER);GradientDrawable tile=shape(tone,7);if(current)tile.setStroke(dp(1),lav);cell.setBackground(tile);
    String day=in?""+d.getDayOfMonth():d.getMonthValue()+"/"+d.getDayOfMonth();
    boolean recorded=data.pomo.optJSONObject(d.toString())!=null;
    add(cell,text(day,15,!now&&m==0&&in?(i==0?sun:i==6?blue:ink):ink,true),W,W);
    add(cell,text(recorded?shortTime(m):"—",14,ink,false),W,W);
    cell.setContentDescription(ds(d)+(now?" 오늘 ":" ")+(recorded?hm(m):"기록 없음"));cell.setOnClickListener(v->showDay(d));
    cell.setOnLongClickListener(v->{week=d.minusDays(d.getDayOfWeek().getValue()%7);selected=d;pickKey="";board();return true;});
   }
  }
  int total=0;for(int i=0;i<7;i++)total+=data.total(ws.plusDays(i));
  LinearLayout foot=add(right,line(H),F,43);fill(foot,text("이번 주    "+ds(ws)+" – "+ds(ws.plusDays(6)),15,lav,false),1);add(foot,text(hm(total),17,white,true),W,W);
  add(right,new View(this),F,1).setBackgroundColor(soft);
 }
 static class PaletteBlend{
  static int mix(int a,int b,float t){return Color.rgb((int)(Color.red(a)*(1-t)+Color.red(b)*t),(int)(Color.green(a)*(1-t)+Color.green(b)*t),(int)(Color.blue(a)*(1-t)+Color.blue(b)*t));}
 }
 Scene beacon;TextView routineText;JSONObject routines;
 String rhythm(){
  if(routines==null)try{routines=new JSONObject(read(getAssets().open("routine.json")));}catch(Exception e){return "";}
  String k="2026-12-26";for(Iterator<String> it=routines.keys();it.hasNext();){String a=it.next();if(a.compareTo(k)>0&&a.compareTo(today().toString())<=0)k=a;}
  String time=LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm",Locale.US));
  List<JSONObject> rows=list(routines.optJSONArray(k));String key=today().getDayOfWeek().getValue()>5?"weekendPlan":"weekdayPlan";
  int i=rows.size()-1;for(int j=0;j<rows.size();j++)if(time.compareTo(rows.get(j).optString("start"))>=0)i=j;
  JSONObject now=rows.get(i),next=null;for(int j=1;j<rows.size();j++){next=rows.get((i+j)%rows.size());if(!next.optString(key).equals(now.optString(key)))break;}
  return now.optString(key)+"   →   "+next.optString("start")+"  "+next.optString(key);
 }
 void calendarMonth(LocalDate first){
  LinearLayout l=panel(),r=row(l);AlertDialog dlg=new AlertDialog.Builder(this).setView(l).setNegativeButton("닫기",null).create();
  button(r,"‹",soft,()->{dlg.dismiss();calendarMonth(first.minusMonths(1));});
  fill(r,text(first.getYear()+"년 "+first.getMonthValue()+"월",19,white,true),1).setGravity(Gravity.CENTER);
  button(r,"›",soft,()->{dlg.dismiss();calendarMonth(first.plusMonths(1));});
  r=add(l,line(H),F,35);for(char day:"일월화수목금토".toCharArray())fill(r,text(""+day,14,mut,true),1).setGravity(Gravity.CENTER);
  int offset=first.getDayOfWeek().getValue()%7;
  for(int i=0;i<42;i++){
   if(i%7==0)r=add(l,line(H),F,60);LocalDate d=first.plusDays(i-offset);
   if(d.getMonth()!=first.getMonth()){grow(r);continue;}
   int m=data.total(d);
   TextView b=fill(r,btn(d.getDayOfMonth()+"\n"+(m>0?m/60+":"+Data.pad(m%60):"—"),m>=360?lav:m>=240?(light()?0xffbee6d6:0xff40675d):m>0?soft:0,()->showDay(d)),1);
   b.setTextSize(13);pad(b,0,0);
  }dlg.show();
 }
 String[] subjects(boolean ordinary){
  LinkedHashSet<String> names=new LinkedHashSet<>();if(!ordinary){names.add(FIN);names.add(COST);}
  try{JSONArray a=array("subjects");for(int i=0;i<a.length();i++){String s=a.optString(i);if(!s.isEmpty()&&!s.equals(FIN)&&!s.equals(COST))names.add(s);}}catch(Exception ignore){}
  return names.toArray(new String[0]);
 }
 void normalForm(String subject){
  LinearLayout form=panel();EditText title=entry(form,"강의명 또는 범위","");LocalDate[] date={today()};
  TextView select=button(form,date[0].toString(),soft,()->{});select.setOnClickListener(v->pickDate(date[0],"수강일",d->{date[0]=d;select.setText(d.toString());}));
  label(form,new Records(data).enabled(subject)?"Day 14 성취도 계산 대상":"기존 과목 · 점수 없이 기록",15,mut);
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle(subject+" 수강 등록").setView(form).setPositiveButton("등록",null).setNegativeButton("취소",null).show();
  dlg.getButton(-1).setOnClickListener(v->{if(val(title).isEmpty()){title.setError("범위를 입력하세요.");return;}
   new Records(data).register(subject,val(title),date[0]);save();dlg.dismiss();pickKey="";selected=data.adjust(date[0]);week=selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));board();});
 }
 void normalFocus(Round a){
  if(a.done()){focusBoard(a);return;}
  if(end>0&&!timerKey.equals(a.key())){ask("진행 중인 집중을 종료할까요?",a.title(),"복습으로 전환",()->{stop(false);normalFocus(a);});return;}
  kind="review";sub=a.sub();if(end==0)startFocus(a.key());focusBoard(a);
 }
 void focusBoard(Round a){week=a.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey=a.key();board();}
 void outcome(Round a,String state,boolean only){
  if(a.key().equals(timerKey))stop(false);
  new Records(data).result(a,state);set(a.r,"markedOnly",only);save();focusBoard(a);
 }
 void ordinaryDone(Round a){
  if(a.done()){ask("처리 취소",a.title()+" · 기록을 미완료로 되돌려요.","확인",()->outcome(a,"undo",false));return;}
  if(!a.l.optBoolean("scoringEnabled")){ask("복습을 완료할까요?",a.title(),"완료",()->outcome(a,"mid",false));return;}
  menu("오늘의 성취도",new String[]{"상 · 혼자 인출했어요","중 · 일부 확인했어요","하 · 다시 봐야 해요"},i->outcome(a,new String[]{"high","mid","low"}[i],false));
 }
 void manualDay(LocalDate d){
  if(end>0){toast("집중을 종료한 후 수정하세요.");return;}
  LinearLayout box=panel();ScrollView scroll=new ScrollView(this);scroll.addView(box);
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle(ds(d)+" · 공부 기록").setView(scroll).setNegativeButton("닫기",null).create();
  String[] options=subjects(false);int[] choice={Math.max(0,Arrays.asList(options).indexOf(sub))};
  TextView subject=button(box,options[choice[0]]+" ▾",soft,()->{});subject.setOnClickListener(v->menu("과목",options,i->{choice[0]=i;subject.setText(options[i]+" ▾");}));
  EditText startAt=entry(box,"시작","06:00"),endAt=entry(box,"종료","06:30");LinearLayout row=row(box);
  for(String act:new String[]{"lecture","review"})fill(row,btn(mode(act)+" 추가",lav,()->{try{
    new Records(data).manual(d,LocalTime.parse(val(startAt)),LocalTime.parse(val(endAt)),options[choice[0]],act);
    save();dlg.dismiss();home();showDay(d);
   }catch(Exception ex){toast(ex instanceof IllegalArgumentException?ex.getMessage():"시각은 06:30 형식이에요.");}}),1);
  JSONObject p=data.pomo.optJSONObject(d.toString());
  if(p!=null)for(JSONObject t:list(p.optJSONArray("timestamps"))){
   String name=t.optString("startTime")+" – "+t.optString("endTime")+"   "+t.optString("subject");
   button(box,name+"   삭제",0,()->ask("기록 삭제",name,"삭제",()->{try{new Records(data).remove(d,t);save();dlg.dismiss();home();showDay(d);}catch(Exception e){toast(e.getMessage());}}));
  }
  if(p!=null)button(box,"이 날짜 집중 기록 모두 삭제",0,()->ask(ds(d)+" 집중 기록을 모두 지울까요?","연결된 복습 시간도 차감돼요. 일기와 식사는 유지해요.","삭제",()->{
   try{write(file("study.previous"),data.pack());new Records(data).clear(d);save();dlg.dismiss();home();}catch(Exception e){toast("기록 확인이 필요해요.");}
  }));
  dlg.show();
 }
 void reviewLog(Round a){
  LinearLayout wrap=panel(),top=row(wrap),box=line(V);
  ScrollView sc=new ScrollView(this);sc.addView(box);
  AlertDialog dlg=new AlertDialog.Builder(this).setView(wrap).create();
  fill(top,text(a.title()+"   ·   Day "+a.day()+"    복습 기록",20,white,true),1);button(top,"닫기",0,dlg::dismiss);
  gap(wrap,12);add(wrap,sc,F,Math.max(120,getResources().getConfiguration().screenHeightDp-265));
  EditText note=entry(box,"주의사항",a.r.optString("orbitNote",""));
  CheckBox binder=add(box,new CheckBox(this),F,48);binder.setTextColor(white);binder.setText("단권화 확인");JSONObject rd=a.at(a.day(),false);binder.setChecked(rd!=null&&rd.optBoolean("binder"));
  ArrayList<Runnable> commits=new ArrayList<>();
  for(JSONObject p:list(a.f.optJSONArray("patterns"))){
   if(p.optBoolean("archived"))continue;
   label(box,"패턴 "+p.optString("number")+"   "+p.optString("name"),18,sun);
   String pid=p.optString("id");int count=p.optInt("questionCount",2);
   LinearLayout marks=rail(box);
   for(int day:DAYS){
    JSONObject round=a.at(day,false);JSONArray values=round==null||round.optJSONObject("marks")==null?null:round.optJSONObject("marks").optJSONArray(pid);
    String value="D"+day+"   ";for(int q=0;q<count;q++)value+=values==null||values.isNull(q)?"· ":values.optString(q)+" ";
    add(marks,text(value,15,day==a.day()?lav:mut,true),W,42);gap(marks,15);
   }
   if(!a.done()&&(a.day()==4||a.day()==7)){
    JSONObject checks=rd==null?null:rd.optJSONObject("objectiveChecks");
    CheckBox check=add(box,new CheckBox(this),F,46);check.setText(a.day()==4?"이번 회차 짝수 완료":"이번 회차 홀수 완료");check.setTextColor(white);
    check.setChecked(checks!=null&&checks.optBoolean(pid));boolean initial=check.isChecked();
    commits.add(()->{if(initial!=check.isChecked()){set(child(a.at(a.day(),true),"objectiveChecks"),pid,check.isChecked());if(check.isChecked())set(p,"objectivePassed",true);}});
   }
   for(String key:new String[]{"held","corrections","objectivePassed","advancedPassed"}){
    CheckBox c=add(box,new CheckBox(this),F,42);c.setText(key.equals("held")?"보류":key.equals("corrections")?"정오표 확인":key.equals("objectivePassed")?"객관식 통과":"2차 연습서 통과");c.setTextColor(white);c.setChecked(p.optBoolean(key));boolean was=c.isChecked();commits.add(()->{if(was!=c.isChecked())set(p,key,c.isChecked());});
   }
   for(String key:new String[]{"objective","advanced"}){
    String[] vals={"미진입","진행 중","완료"};int[] idx={Math.max(0,Arrays.asList(vals).indexOf(p.optString(key)))};
    String name=key.equals("objective")?"객관식":"2차 연습서";
    TextView b=button(box,name+" · "+vals[idx[0]],soft,()->{});b.setOnClickListener(v->menu(name,vals,i->{idx[0]=i;b.setText(name+" · "+vals[i]);}));commits.add(()->set(p,key,vals[idx[0]]));
   }
   if(a.day()!=1){
    String[] vals={"미진입","짝수 완료","홀수 완료"};JSONObject progress=rd==null?null:rd.optJSONObject("objectiveProgress");
    int[] sel={progress==null?0:Math.max(0,Arrays.asList(vals).indexOf(progress.optString(pid)))};
    TextView b=button(box,"이번 회차 · "+vals[sel[0]],soft,()->{});b.setOnClickListener(v->menu("객관식",vals,i->{sel[0]=i;b.setText("이번 회차 · "+vals[i]);}));
    int original=sel[0];commits.add(()->{if(sel[0]!=original){set(child(a.at(a.day(),true),"objectiveProgress"),pid,vals[sel[0]]);if(sel[0]>0)set(p,"objectivePassed",true);}});
   }
   gap(box,12);
  }
  gap(wrap,14);button(wrap,"기록 저장",lav,()->{set(a.r,"orbitNote",val(note));set(a.at(a.day(),true),"binder",binder.isChecked());for(Runnable job:commits)job.run();save();dlg.dismiss();});dlg.show();
  dlg.getWindow().setBackgroundDrawable(shape(card,20));dlg.getWindow().setLayout(Math.min(dp(680),getResources().getDisplayMetrics().widthPixels-dp(30)),W);
 }
 void mealClock(){
  long started=prefs.getLong("mealStart",0);
  if(started==0){if(end>0){toast("먼저 집중을 종료하세요.");return;}prefs.edit().putLong("mealStart",System.currentTimeMillis()).apply();home();toast("식사 시작 · 생활 기록에서 종료해요.");return;}
  LinearLayout form=panel();EditText food=entry(form,"식단","");presets(form,food);
  new AlertDialog.Builder(this).setTitle("식사 "+((System.currentTimeMillis()-started)/60000)+"분").setView(form).setNegativeButton("계속",null).setNeutralButton("취소", (d,i)->ask("식사 기록을 취소할까요?","진행 중인 식사만 취소해요.","취소하기",()->{prefs.edit().remove("mealStart").apply();home();})).setPositiveButton("식사 종료",(d,i)->{
   try{long now=System.currentTimeMillis();LocalDateTime t=LocalDateTime.ofInstant(Instant.ofEpochMilli(started),ZoneId.systemDefault());
    DateTimeFormatter fmt=DateTimeFormatter.ofPattern("HH:mm",Locale.US);JSONObject meals=new JSONObject(data.root.getString("meals"));
    arr(meals,t.toLocalDate().toString()).put(obj("id","meal_"+uid(),"startTime",t.format(fmt),"endTime",LocalTime.now().format(fmt),"minutes",Math.max(1,(now-started)/60000),"timestamp",started,"menu",val(food)));set(data.root,"meals",meals.toString());evaluate("meal");write(file("study"),data.pack());prefs.edit().remove("mealStart").apply();home();
   }catch(Exception e){toast("식사 기록을 저장하지 못했어요.");}}).show();
 }
 void presets(LinearLayout form,EditText food){
  button(form,"등록 식단 선택",soft,()->{String[] choices=new Continuity(data).menus();menu("등록 식단",choices,i->food.setText(choices[i]));});
  button(form,"입력한 식단을 목록에 추가",0,()->{if(val(food).isEmpty())return;for(String x:new Continuity(data).menus())if(Continuity.food(x).equals(Continuity.food(val(food)))){toast("이미 등록된 식단이에요.");return;}arr(data.root,"orbitMealPresets").put(val(food));save();toast("식단을 추가했어요.");});
 }
 void life(){
  menu("생활 기록",new String[]{"식사 시간 기록","취침과 기상 시각","오늘 기록 보기",prefs.getLong("mealStart",0)>0?"식사 종료":"식사 타이머 시작"},this::lifeForm);
 }
 void lifeForm(int i){if(i==3){mealClock();return;}
   if(i==2){showDay(today());return;}
   JSONObject log=data.logs.optJSONObject(today().toString());if(log==null)log=obj();
   LinearLayout form=panel();EditText begin=add(form,new EditText(this),F,W),finish=add(form,new EditText(this),F,W);
   DateTimeFormatter fmt=DateTimeFormatter.ofPattern("HH:mm",Locale.US);
   EditText food=entry(form,"식단 (선택)","");if(i!=0){form.removeViewAt(form.getChildCount()-1);form.removeViewAt(form.getChildCount()-1);}else presets(form,food);
   begin.setTextColor(white);finish.setTextColor(white);begin.setHint("취침  21:30");finish.setHint("기상  05:00");
   begin.setText(i==0?LocalTime.now().minusMinutes(30).format(fmt):log.optString("bedTime"));finish.setText(i==0?LocalTime.now().format(fmt):log.optString("wakeTime"));
   AlertDialog dialog=new AlertDialog.Builder(this).setTitle(i==0?"오늘 식사 시작 · 종료":"취침 · 오늘 기상").setView(form).setNegativeButton("취소",null).setPositiveButton("저장",null).create();dialog.show();
   dialog.getButton(-1).setOnClickListener(v->{try{
    String a=begin.getText().toString().trim(),b=finish.getText().toString().trim();LocalTime x=LocalTime.parse(a),y=LocalTime.parse(b);
    if(i==0){int minutes=(int)Duration.between(x,y).toMinutes();if(minutes<=0)throw new IllegalArgumentException();JSONObject meals=new JSONObject(data.root.isNull("meals")?"{}":data.root.getString("meals"));arr(meals,today().toString()).put(obj("id","meal_"+uid(),"startTime",a,"endTime",b,"minutes",minutes,"timestamp",System.currentTimeMillis(),"menu",val(food)));set(data.root,"meals",meals.toString());}
    else{if(x.equals(y)||y.isAfter(LocalTime.now())){toast("취침과 기상 시각을 확인하세요.");return;}JSONObject o=child(data.logs,today().toString());set(o,"bedTime",a);set(o,"wakeTime",b);set(o,"bedDateType",x.isAfter(y)?"prev":"same");set(o,"wakeDate",today().toString());set(o,"bedDate",(x.isAfter(y)?today().minusDays(1):today()).toString());set(o,"updatedAt",System.currentTimeMillis());}
    evaluate(i==0?"meal":"sleep");save();dialog.dismiss();
   }catch(Exception e){toast("시각을 05:00 형식으로 확인하세요.");}});
 }
 void editRound(Round a){
  if(end>0){toast("집중이 끝난 뒤 수정할 수 있어요.");return;}
  EditText name=new EditText(this);name.setTextColor(white);name.setText(a.l.optString("title"));
  LinearLayout form=panel();add(form,name,F,W);ArrayList<CheckBox> checks=new ArrayList<>();List<JSONObject> patterns=list(a.f==null?null:a.f.optJSONArray("patterns"));
  for(JSONObject p:patterns){
   CheckBox box=add(form,new CheckBox(this),F,W);box.setTextColor(white);box.setText(p.optString("number")+"   "+p.optString("name"));box.setChecked(!p.optBoolean("archived"));checks.add(box);
  }
  ScrollView sc=new ScrollView(this);sc.addView(form);
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle("수강 범위 수정 · 전체 회차 적용").setView(sc).setNegativeButton("취소",null).setPositiveButton("저장",null).create();dlg.show();
  dlg.getButton(-1).setOnClickListener(v->{
   String title=name.getText().toString().trim();if(title.isEmpty()){name.setError("범위를 입력하세요.");return;}
   Set<Integer> used=data.used(a.sub());boolean any=false;
   for(int i=0;i<checks.size();i++)if(checks.get(i).isChecked()){any=true;JSONObject p=patterns.get(i);if(p.optBoolean("archived")&&used.contains(num(p))){toast("다른 강의에 등록된 패턴이에요.");return;}}
   if(!any&&!checks.isEmpty()){toast("패턴을 하나 이상 선택하세요.");return;}
   for(int i=0;i<checks.size();i++)set(patterns.get(i),"archived",!checks.get(i).isChecked());
   set(a.l,"title",title);if(a.f!=null)set(a.f,"title",title);save();dlg.dismiss();board();
  });
 }
 void showDay(LocalDate d){
  StringBuilder s=new StringBuilder();for(JSONObject o:list(data.sessions.optJSONArray(d.toString())))s.append(o.optString("startTime")+" – "+o.optString("endTime")+"   "+o.optString("subject","")+"   "+o.optString("type").replace("focus",mode(o.optString("activityType")))+"\n");
  JSONObject l=data.logs.optJSONObject(d.toString());if(l!=null)s.append("\n취침 "+l.optString("bedTime","—")+"   기상 "+l.optString("wakeTime","—")+"\n"+l.optString("diary",l.optString("note","")));
  try{for(JSONObject o:list(new JSONObject(data.root.getString("meals")).optJSONArray(d.toString())))s.append("\n식사 "+o.optString("startTime")+" – "+o.optString("endTime"));}catch(Exception ignore){}
  new AlertDialog.Builder(this).setTitle(ds(d)+"   "+hm(data.total(d))).setMessage(s.length()==0?"기록이 없어요.":s.toString()).setNegativeButton("식사 · 일기",(v,i)->editLife(d)).setNeutralButton("공부 기록 편집",(v,i)->manualDay(d)).setPositiveButton("닫기",null).show();
 }
 void jot(){
  JSONObject log=child(data.logs,today().toString());JSONArray a=arr(log,"quickEntries");EditText edit=new EditText(this);edit.setHint("지금 떠오른 생각");edit.setMinLines(2);
  StringBuilder msg=new StringBuilder();for(JSONObject o:list(a))msg.append(o.optString("text")).append("\n");
  new AlertDialog.Builder(this).setTitle("오늘의 한 줄").setMessage(msg.toString()).setView(edit).setPositiveButton("기록",(d,i)->{String s=edit.getText().toString().trim();if(!s.isEmpty()){a.put(obj("id",uid(),"text",s,"createdAt",now(),"time",LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm",Locale.US))));String old=log.optString("diary",log.optString("note",""));String entry="["+a.optJSONObject(a.length()-1).optString("time")+"] "+s;
   String merged=old.isEmpty()?entry:old+"\n"+entry;set(log,"diary",merged);set(log,"note",merged);set(log,"updatedAt",System.currentTimeMillis());save();toast("기록했어요.");}}).setNegativeButton("취소",null).show();
 }
 LocalDate selected,homeWeek;
 int boardY;LocalDate previousDay;void board(){
  base("week");LocalDate t=today();
  if(selected==null||selected.isBefore(week)||selected.isAfter(week.plusDays(6)))selected=t.isBefore(week)||t.isAfter(week.plusDays(6))?week:t;
  List<Round> rs=data.range(week,week.plusDays(6));chosen=null;
  for(Round a:rs)if(a.key().equals(pickKey)){selected=a.date();chosen=a;}
  LinearLayout head=rail(body);button(head,"‹",soft,()->{pickKey="";week=week.minusWeeks(1);board();});
  button(head,ds(week)+" – "+ds(week.plusDays(6)),0,()->{thisWeek();selected=t;pickKey="";board();});
  button(head,"›",soft,()->{pickKey="";week=week.plusWeeks(1);board();});gap(head,14);
  button(head,"오늘",soft,()->{thisWeek();selected=t;pickKey="";board();});
  List<Round> late=data.range(null,t.minusDays(1));late.removeIf(Round::done);
  if(!late.isEmpty())button(head,"밀린 복습 "+late.size(),0,()->menu("밀린 복습",new String[]{"회차 열기","여러 회차 이동"},i->{if(i==0)choose(late,false);else multiMove(late);}));
  gap(head,10);button(head,"＋ 복습 등록",lav,this::registerMenu);gap(head,8);button(head,"휴가",soft,this::holidays);gap(head,8);button(head,"재배치",soft,this::redistribute);gap(body,10);
  LinearLayout days=add(body,line(H),F,compact?91:100);
  for(int i=0;i<7;i++){
   LocalDate date=week.plusDays(i);boolean on=date.equals(selected),now=date.equals(t);
   List<Round> entries=data.range(date,date);int n=entries.size(),done=0;
   for(Round entry:entries)if(entry.r.optBoolean("isCompleted"))done++;
   if(i>0)gap(days,compact?4:9);
   LinearLayout dayCell=fill(days,line(V),1);dayCell.setGravity(Gravity.CENTER);
   GradientDrawable tile=shape(on?lav:card,13);if(now&&!on)tile.setStroke(dp(2),lav);
   dayCell.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x406497a0),tile,null));
   int ink=on?bg:white,caption=on?bg:i==0?sun:i==6?blue:mut;
   boolean narrow=getResources().getConfiguration().screenWidthDp<600;
   String dow=String.valueOf("일월화수목금토".charAt(i));
   String number=date.getDayOfMonth()==1?date.getMonthValue()+"/1":""+date.getDayOfMonth();
   if(compact){
    add(dayCell,text(now?"오늘":dow,14,caption,true),W,W);
    TextView num=add(dayCell,text(number,narrow?21:25,ink,true),W,W);num.setTypeface(Typeface.create("sans-serif-medium",Typeface.BOLD));
   }else{
    LinearLayout dateRow=add(dayCell,line(H),F,45);dateRow.setGravity(Gravity.CENTER);
    TextView num=add(dateRow,text(number,30,ink,true),W,W);num.setTypeface(Typeface.create("sans-serif-medium",Typeface.BOLD));
    gap(dateRow,8);add(dateRow,text(dow+(now?" · 오늘":"요일"),16,caption,true),W,W);
   }
   String progress=n==0?(narrow?"—":"일정 없음"):done==n?"✓ "+n+(narrow?"":"건 완료"):done+" / "+n+(compact?"":"  완료");
   add(dayCell,text(progress,narrow?12:14,on?bg:done==n&&n>0?mint:mut,false),W,W);
   gap(dayCell,5);LinearLayout track=add(dayCell,line(H),F,3);pad(track,compact?7:22,0);
   if(n>0){if(done>0)fill(track,new View(this),done).setBackground(shape(on?bg:lav,3));if(n>done)fill(track,new View(this),n-done).setBackground(shape(on?0x44586672:soft,3));}
   dayCell.setContentDescription(ds(date)+" "+dow+"요일 "+(now?"오늘 ":"")+n+"건 중 "+done+"건 완료");dayCell.setSelected(on);
   dayCell.setOnClickListener(v->{selected=date;pickKey="";board();});
  }
  gap(body,14);
  List<Round> day=data.range(selected,selected);day.sort(Comparator.comparing(Round::done));int n=day.size(),complete=0;
  for(Round a:day)if(a.r.optBoolean("isCompleted"))complete++;
  if(chosen==null&&n>0)chosen=day.get(0);
  LinearLayout wrap=compact?scroll(body):fill(body,line(H),1);
  LinearLayout pane=compact?add(wrap,line(V),F,W):fill(wrap,line(V),1);
  if(!compact)gap(wrap,22);
  LinearLayout all=compact?wrap:scroll(fill(wrap,line(V),1.85f));
  LinearLayout hero=add(all,line(V),F,compact?145:146);pad(hero,24,17);
  Scene sky=new Scene(this,"bay"+(n==0?0:Math.round(8f*complete/n)));sky.n=n;sky.done=complete;sky.seed=selected.toEpochDay();hero.setBackground(sky);
  palette(false);label(hero,ds(selected)+"   /   복습",17,white);gap(hero,6);label(hero,complete+" / "+n,33,white);gap(hero,4);label(hero,n==0?"예정 없음":n==complete?"항구 도착":"완료한 복습",15,sun);
  palette(light());gap(all,15);label(pane,selected.format(DateTimeFormatter.ofPattern("M월 d일 EEEE",Locale.KOREAN))+"    ·    복습 "+n+"건",20,white);gap(pane,10);
  LinearLayout cards=compact?add(pane,line(V),F,W):scroll(pane);
  if(!selected.equals(previousDay))boardY=0;previousDay=selected;
  if(!compact){ScrollView sc=(ScrollView)cards.getParent();int keep=boardY;sc.post(()->sc.scrollTo(0,keep));sc.setOnScrollChangeListener((v,x,y,ox,oy)->{if(v.isAttachedToWindow())boardY=y;});}
  for(Round a:day){
   LinearLayout r=add(cards,line(H),F,78);pad(r,12,4);
   GradientDrawable tile=shape(a==chosen?(light()?0xffdef5f5:0xff203338):card,12);if(a==chosen)tile.setStroke(dp(1),lav);r.setBackground(tile);
   TextView dayTag=add(r,text("Day "+a.day(),15,a.sub().equals(FIN)?lav:sun,true),69,36);dayTag.setGravity(Gravity.CENTER);dayTag.setBackground(shape(soft,10));gap(r,12);
   LinearLayout words=fill(r,line(V),1);words.setGravity(Gravity.CENTER_VERTICAL);
   TextView title=label(words,a.title()+(a.f==null?"":"강"),18,white);title.setMaxLines(1);title.setEllipsize(TextUtils.TruncateAt.END);
   List<Q> set=data.queue(a);int marked=0;for(Q q:set)if(!data.grade(a,q,a.day()).isEmpty())marked++;
   gap(words,3);label(words,a.r.optBoolean("isSkipped")?"건너뜀":a.done()?"완료":set.isEmpty()?"회차 확인":marked+" / "+set.size()+" 문항 기록",14,mut);
   button(r,a.done()?"보기":"열기  ›",0,()->{if(a.done()){pickKey=a.key();board();}else openRound(a);}).setTextColor(lav);
   r.setOnClickListener(v->{pickKey=a.key();board();});gap(cards,6);
  }
  if(chosen==null){label(pane,"이날은 복습 일정이 없어요.",16,mut);return;}
  Round a=chosen;LinearLayout detail=add(all,panel(),F,W),more=detail,meters=detail;
  LinearLayout titleRow=row(more);titleRow.addView(text(a.title()+(a.f!=null?"강":"")+"     ·     Day "+a.day(),compact?21:26,white,true),lp(0,48,1));
  button(titleRow,"수강 관리",0,()->courseActions(a));if(!a.done())button(titleRow,"일정 이동",soft,()->move(a));gap(more,12);
  List<Q> tasks=data.queue(a);int done=0;Q first=null;
  for(Q q:tasks)if(!data.grade(a,q,a.day()).isEmpty())done++;else if(first==null)first=q;
  String stage=a.f==null?"일반 복습"+(a.l.has("score14")?"   "+a.l.optInt("score14")+"점  "+(a.l.optInt("score14")<70?"재복습 필수":a.l.optInt("score14")<80?"재복습 권장":"통과"):""):a.day()==1?"패턴 예제":a.day()==4?"예제 → 짝수 객관식":a.day()==7?"예제 → 홀수 객관식":a.day()==14?"△ · × 다시 풀기":"범위 누적 복습";
  label(more,(a.done()?"완료  ·  ":"")+stage+(tasks.isEmpty()?"":"      "+done+" / "+tasks.size()+" 문항 기록"),16,mut);
  LinearLayout actions=line(H);
  if(!tasks.isEmpty()&&first!=null&&!a.done()){
   gap(more,14);LinearLayout next=add(more,line(H),F,W);next.setBackground(shape(soft,14));pad(next,14,10);
   LinearLayout info=fill(next,line(V),1);
   label(info,"다음 문항    ·    "+(tasks.size()-done)+"개 남음",14,lav);gap(info,5);
   label(info,patternTitle(a,first)+"   ·   "+first.text(),compact?17:20,white);
   button(next,done>0?"이어 풀기   →":"복습 시작   →",lav,()->openRound(a));
  }
  gap(meters,8);if(!tasks.isEmpty()){
   LinearLayout stages=add(meters,line(H),F,58);
   int[] totals=new int[2],completed=new int[2];
   for(Q q:tasks){int i=q.obj()?1:0;totals[i]++;if(!data.grade(a,q,a.day()).isEmpty())completed[i]++;}
   for(int i=0;i<2;i++)if(totals[i]>0){
    LinearLayout seg=fill(stages,line(V),1);pad(seg,0,9);
    label(seg,(i==0?"패턴 예제":"객관식")+"     "+completed[i]+" / "+totals[i],16,i==0?lav:sun);
    gap(seg,7);LinearLayout meter=add(seg,line(H),F,5);
    if(completed[i]>0)fill(meter,new View(this),completed[i]).setBackground(shape(i==0?lav:sun,5));
    if(completed[i]<totals[i])fill(meter,new View(this),totals[i]-completed[i]).setBackground(shape(soft,5));gap(stages,18);
   }
   if(a.done()||first==null)button(actions,a.done()?"복습표 보기":"다시 보기",lav,()->{if(a.done()){review=a;queue=tasks;batch();}else openRound(a);});
   if(!a.done())button(actions,"복습표",soft,()->{review=a;queue=tasks;batch();});
  }
  else label(more,a.day()==14?"재풀이 대상이 없어요. 객관식 기록을 가져왔는지 확인하세요.":"직접 복습 후 완료를 기록하세요.",15,mut);
  if(a.f==null&&a.l.optBoolean("scoringEnabled")&&a.r.optBoolean("isCompleted"))button(actions,"성취도 수정",soft,()->menu("성취도",new String[]{"상","중","하"},i->{String v=new String[]{"high","mid","low"}[i];new Records(data).result(a,v,a.r.optBoolean("isCompleted"));save();board();}));
  if(a.f==null&&!a.done()){
   button(actions,"단권화만 완료",0,()->ask("단권화만 완료",a.title(),"기록",()->outcome(a,"mid",true)));
   button(actions,a.key().equals(timerKey)?"집중 종료":"집중 시작",lav,()->{if(a.key().equals(timerKey))timerActions();else normalFocus(a);});
   if(a.day()!=1)button(actions,"건너뛰기",0,()->menu("이 회차만 건너뛰기",new String[]{"건너뛰기","단권화만 진행"},i->outcome(a,"skip",i==1)));
  }
  if(a.f!=null){
   button(actions,"복습 기록",0,()->reviewLog(a));JSONObject r=a.at(a.day(),false);
   if(r!=null&&r.optJSONObject("timer")!=null&&r.optJSONObject("timer").optLong("spent")>0){
    long mins=r.optJSONObject("timer").optLong("spent")/60000;
    button(titleRow,mins+"분",0,()->menu("누적 복습 "+mins+"분",new String[]{"이 회차 시간 초기화"},i->resetCycle(a))).setTextColor(mut);
   }
  }
  gap(actions,8);button(actions,a.r.optBoolean("isSkipped")?"건너뛰기 취소":a.done()?"완료 취소":"복습 완료",soft,()->finishReview(a));
  gap(more,12);HorizontalScrollView strip=add(more,new HorizontalScrollView(this),F,W);strip.addView(actions);
  if(!tasks.isEmpty()){
   gap(more,20);label(more,"패턴별 진도",18,white);gap(more,8);
   Map<Integer,List<Q>> groups=new LinkedHashMap<>();
   for(Q q:tasks)groups.computeIfAbsent(q.n,x->new ArrayList<>()).add(q);
   for(List<Q> group:groups.values()){
    Q q=group.get(0);int marks=0,index=-1;
    for(Q item:group){if(!data.grade(a,item,a.day()).isEmpty())marks++;else if(index<0)index=tasks.indexOf(item);}
    final int dest=index<0?tasks.indexOf(q):index;
    LinearLayout row=row(more);fill(row,text(patternTitle(a,q),16,white,true),1);
    button(row,marks+" / "+group.size()+"    ›",0,()->openAt(a,tasks,dest)).setTextColor(marks==group.size()?mint:mut);
    row.setOnClickListener(v->openAt(a,tasks,dest));add(more,new View(this),F,1).setBackgroundColor(soft);
   }
  }
  sync();
 }
 String patternTitle(Round a,Q q){
  JSONObject pattern=data.pattern(a.sub(),q.n);
  return (q.n>100?"별도":"패턴 "+Data.pad(q.n))+"    "+(pattern==null?"":pattern.optString("title"));
 }
 void openAt(Round a,List<Q> tasks,int dest){
  if(end>0&&!a.key().equals(timerKey)){ask("집중 전환","현재 집중을 종료하고 이 복습을 열까요?","전환",()->{stop(false);openAt(a,tasks,dest);});return;}
  autoStart=!a.done()&&end==0;review=a;queue=tasks;jump(dest);
 }
 void finishReview(Round a){if(a.f==null){ordinaryDone(a);return;}
  int left=0;for(Q q:data.queue(a))if(data.grade(a,q,a.day()).isEmpty())left++;
  ask(a.done()?"미완료로 바꿀까요?":"이 회차를 완료할까요?",a.title()+"　Day "+a.day()+(left>0?"\n미입력 "+left+"문항":""),"확인",()->{if(a.key().equals(timerKey))stop(false);set(a.r,"isSkipped",false);a.finish(!a.r.optBoolean("isCompleted"));save();pickKey=a.key();board();});
 }
 void move(Round a){DatePickerDialog picker=new DatePickerDialog(this,(v,y,m,d)->{
  LocalDate target=LocalDate.of(y,m+1,d);if(data.holiday(target)){toast("휴가일에는 복습을 배치할 수 없어요.");return;}
  ask(ds(target)+"로 이동",a.title()+" Day "+a.day()+"만 옮겨요. 선택한 날짜의 기존 복습 "+data.range(target,target).size()+"건","이동",()->{
   if(!a.r.has("scheduledDate"))set(a.r,"scheduledDate",a.date().toString());set(a.r,"targetDate",target.toString());week=target.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey=a.key();save();board();});
 },a.date().getYear(),a.date().getMonthValue()-1,a.date().getDayOfMonth());
 try{picker.getDatePicker().setMinDate(LocalDate.parse(a.l.optString("dateAdded")).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli());}catch(Exception ignored){}picker.show();}
 void choose(List<Round> rs,boolean direct){
  if(rs.isEmpty()){toast("해당 복습이 없어요.");return;}
  String[] opts=new String[rs.size()];for(int j=0;j<rs.size();j++){Round a=rs.get(j);opts[j]=ds(a.date())+"    "+a.title()+"   ·   Day "+a.day();}
  menu(direct?"오늘의 복습":"밀린 복습",opts,i->{Round a=rs.get(i);if(direct)openRound(a);else{week=a.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey=a.key();board();}});
 }
 void todayPick(){
  List<Round> rs=data.range(today(),today());rs.removeIf(Round::done);
  if(rs.isEmpty()){ask("오늘 남은 복습이 없어요.",sub+" 자습을 시작할까요?","자습 시작",()->{startFocus("");home();});return;}choose(rs,true);
 }
 void registerMenu(){menu("수강 등록",new String[]{"재무회계","원가관리회계","재무 별도 논점","원가 별도 논점","일반 과목"},i->{if(i==4){String[] names=subjects(true);if(names.length==0)manage(2);else menu("일반 과목",names,j->normalForm(names[j]));return;}String subject=i%2==0?FIN:COST;if(i<2)register(subject);else extraMenu(subject);});}
 void extraMenu(String s){
  String[] items=new String[s.equals(FIN)?28:17];for(int j=0;j<items.length;j++)items[j]=data.pattern(s,101+j).optString("title");
  menu("별도 논점  ·  Day 4, 7, 14",items,i->{try{data.register(s,items[i],101+i,101+i,today());save();thisWeek();selected=today().plusDays(3);week=selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey="";board();}catch(Exception e){toast(e.getMessage());}});
 }
 void register(String s){
  LinearLayout form=panel();EditText name=new EditText(this);name.setTextColor(white);name.setHintTextColor(mut);name.setHint("강의 범위  예) 1–4강");add(form,name,F,W);
  ArrayList<Integer> ids=new ArrayList<>();ArrayList<String> choices=new ArrayList<>();Set<Integer> used=data.used(s);
  LocalDate[] course={today()};TextView date=button(form,ds(today())+" 수강 ▾",soft,()->{});date.setOnClickListener(v->pickDate(course[0],"수강 날짜",d->{course[0]=d;date.setText(ds(d)+" 수강 ▾");}));
  int pre=0;for(int i=1;i<=(s.equals(FIN)?70:35);i++)if(!used.contains(i)){if(i==pat)pre=ids.size();ids.add(i);choices.add(Data.pad(i)+"   "+data.pattern(s,i).optString("title"));}
  if(ids.isEmpty()){toast("등록할 패턴이 없어요.");return;}
  Spinner a=new Spinner(this),b=new Spinner(this);
  for(Spinner x:new Spinner[]{a,b}){label(form,x==a?"시작 패턴":"마지막 패턴",15,mut);x.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,choices));add(form,x,F,55);x.setSelection(pre);}
  TextView preview=label(form,"",15,lav);
  AdapterView.OnItemSelectedListener update=new AdapterView.OnItemSelectedListener(){public void onNothingSelected(AdapterView<?> v){}public void onItemSelected(AdapterView<?> v,View view,int pos,long id){
   int lo=ids.get(a.getSelectedItemPosition()),hi=ids.get(b.getSelectedItemPosition());if(v==a&&hi<lo){b.setSelection(pos);return;}
   int count=0;for(int n=lo;n<=hi;n++)count+=data.pattern(s,n).optJSONArray("pages").length()-1;preview.setText("패턴 "+lo+"–"+hi+"   ·   예제 "+count+"문제");
  }};
  a.setOnItemSelectedListener(update);b.setOnItemSelectedListener(update);
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle(s+" 수강 완료 · 복습 등록").setView(form).setNegativeButton("나중에",null).setPositiveButton("등록",null).create();dlg.show();
  dlg.getButton(-1).setOnClickListener(v->{try{int lo=ids.get(a.getSelectedItemPosition()),hi=ids.get(b.getSelectedItemPosition());String t=name.getText().toString().trim();data.register(s,t.isEmpty()?Data.pad(lo)+"–"+Data.pad(hi):t,lo,hi,course[0]);save();dlg.dismiss();selected=data.adjust(course[0]);week=selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey="";board();}catch(Exception e){toast(e.getMessage());}});
 }
 int weekShift;
 void report(){
  base("report");LinearLayout l=scroll(body);LocalDate first=today().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY)).plusWeeks(weekShift);LocalDate now=first.plusDays(6);
  LinearLayout heads=rail(l);button(heads,"‹ 이전 주",soft,()->{weekShift--;report();});button(heads,ds(first)+" ~ "+ds(now)+(weekShift==0?"   ·   이번 주":"   ·   이번 주로 이동"),0,()->{weekShift=0;report();});if(weekShift<0)button(heads,"다음 주 ›",soft,()->{weekShift++;report();});gap(l,14);
  int lect=0,rev=0;for(int j=0;j<7;j++){LocalDate d=now.minusDays(j);lect+=data.minutes(d,"lecture");rev+=data.minutes(d,"review");}
  int days=0;for(int j=0;j<7;j++)if(data.total(now.minusDays(j))>0)days++;LinearLayout sky=add(l,line(V),F,compact?178:190);sky.setBackground(new Scene(this,"rise"+days));pad(sky,25,26);palette(false);label(sky,"공부한 날     "+days+" / 7",18,sun);gap(sky,18);label(sky,"주간 집중    "+hm(lect+rev),26,white);label(sky,"강의 "+hm(lect)+"     복습·자습 "+hm(rev),17,lav);gap(l,22);
  palette(light());
  LinearLayout chart=add(l,panel(),F,W);LinearLayout key=rail(chart);
  add(key,text("요일별 공부시간      ",20,white,true),W,36);add(key,text("●  강의      ",16,lav,true),W,W);add(key,text("●  복습·자습",16,sun,true),W,W);
  plot(chart,first,7,false);
  Map<String,Integer> sums=new LinkedHashMap<>();for(int i=0;i<7;i++){JSONObject day=data.pomo.optJSONObject(first.plusDays(i).toString());if(day!=null)for(JSONObject t:list(day.optJSONArray("timestamps")))sums.merge(t.optString("subject","미지정"),t.optInt("minutes"),Integer::sum);}
  int daily=6;for(int j=0;j<7;j++){String date=first.plusDays(j).toString();for(JSONObject v:list(data.vacations))if(!v.optBoolean("reviewOnly")&&date.compareTo(v.optString("startDate"))>=0&&date.compareTo(v.optString("endDate"))<=0){daily--;break;}}
  daily=Math.max(0,daily);gap(l,15);LinearLayout sumsRow=rail(l);add(sumsRow,text("주간 목표   "+daily*6+" ~ "+daily*7+"시간        ",17,white,true),W,48);
  for(Map.Entry<String,Integer> e:sums.entrySet())add(sumsRow,text(e.getKey()+"    "+hm(e.getValue())+"       ",17,tint(e.getKey(),mut),true),W,48);
 }
 void thought(){
  String[] what={"더 좋은 공부법이 떠오른다","현재 방법이 틀린 것 같다","시간을 낭비하는 것 같다","합격할 수 있을지 불안하다","AI 발전으로 미래가 불안하다","계획대로 하지 못했다","확신이 들지 않는다","불안한 생각이 반복된다"},how={"풀던 문제를 마치고 나중에 검토한다.","충분히 실행했는지 먼저 확인한다.","실제 결과를 확인할 때까지 판단을 보류한다.","합격 여부보다 오늘의 학습에 집중한다.","진로 판단과 오늘의 공부를 분리한다.","지금 가능한 행동 하나부터 재개한다.","확신이 없는 상태에서 작은 행동을 시작한다.","생각은 허용하되 행동은 유지한다."};
  menu("확신이 없어도 시작할 수 있어요",what,i->manualGuide(what[i],how[i],0));
 }
 void reminder(){
  boolean next=!prefs.getBoolean("guideReminder",false);
  if(next&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},38);return;}
  prefs.edit().putBoolean("guideReminder",next).apply();ThoughtAlarm.update(this);settings();
 }
 public void onRequestPermissionsResult(int req,String[] p,int[] result){super.onRequestPermissionsResult(req,p,result);if(req==38&&result.length>0&&result[0]==0)reminder();if(req==36&&end>0)FocusAlarm.schedule(this,end);}
 protected void onNewIntent(Intent intent){super.onNewIntent(intent);if(ThoughtAlarm.ACTION.equals(intent.getAction())&&data!=null)thought();}
 int rangeDays=7;
 void plot(LinearLayout box,LocalDate first,int n,boolean rest){
  HorizontalScrollView h=add(box,new HorizontalScrollView(this),F,compact?232:260);h.setFillViewport(true);
  h.addView(new Trend(this,first,n,rest),dp(60+64*n),-1);
  h.post(()->h.fullScroll(View.FOCUS_RIGHT));
 }
 void recovery(){
  base("rest");LinearLayout l=scroll(body);LinearLayout quiet=add(l,line(V),F,175);quiet.setBackground(new Scene(this,"rest"));pad(quiet,24,27);palette(false);
  label(quiet,"회복지원",26,white);gap(quiet,12);label(quiet,"잠시 멈춘 자리에서 다시 시작해요.",17,lav);gap(l,14);
  palette(light());LinearLayout choices=rail(l);String[] items={"생각이 많아질 때","시작이 어려울 때","흐름이 끊겼을 때"};String[] help={"지금 해결하고 싶은 생각을 한 줄만 적고, 5분 동안 풀던 문제를 이어가요.","교재를 열고 첫 번째 조건에 밑줄 하나만 그어 봐요.","마지막으로 읽은 줄을 찾고, 그다음에 필요한 계산 하나만 적어 봐요."};
  for(int i=0;i<items.length;i++){int j=i;button(choices,items[i],soft,()->{if(j==0)thought();else manualGuide(items[j],help[j],j);});gap(choices,8);}gap(l,10);
  button(choices,"한 줄 남기기",0,this::jot);gap(choices,8);button(choices,end>0?"공부 이어가기":"공부방으로",lav,()->{if(end>0)resume();else home();});
  LinearLayout chart=add(l,panel(),F,W),head=compact?rail(chart):row(chart);
  add(head,text("평소와 변수일의 공부시간",20,white,true),W,W);if(!compact)grow(head);
  for(int n:new int[]{4,7,14}){gap(head,5);button(head,n+"일",rangeDays==n?lav:0,()->{rangeDays=n;recovery();});}
  LinearLayout key=rail(chart);add(key,text("●  사용 전     ",15,mut,true),W,36);add(key,text("●  사용 이후     ",15,lav,true),W,W);add(key,text("┄  미사용 가정",15,sun,true),W,W);
  plot(chart,today().minusDays(rangeDays-1),rangeDays,true);
  label(chart,"점선은 설정에 따른 추정치예요. 날짜를 누르면 실제 기록과 비교할 수 있어요.",15,mut);
  gap(l,18);events(l);
 }
 void startFocus(String key){if(end>0)return;if(prefs.getLong("mealStart",0)>0){mealClock();return;}timerKey=key;timerSub=sub;timerType=kind;start=System.currentTimeMillis();end=start+duration*60000L;timerId=uid();prefs.edit().putLong("start",start).putLong("end",end).putString("round",key).putString("type",kind).putString("sub",sub).putString("id",timerId).apply();FocusAlarm.schedule(this,end);sync();}
 void stop(boolean completed){autoStart=false;if(end==0)return;data.focus(start,Math.min(end,System.currentTimeMillis()),timerSub,timerType,timerId,completed,timerKey);evaluate("study");save();end=0;start=0;timerKey="";prefs.edit().putLong("end",0).putLong("start",0).putString("round","").apply();FocusAlarm.schedule(this,0);sync();Continuation.schedule(this);}
 void timerActions(){
  if(end==0){if(screen.equals("reader")&&review!=null&&review.done()){toast("완료한 회차입니다.");return;}startFocus(screen.equals("reader")&&review!=null?review.key():"");if(!screen.equals("reader"))home();return;}
  String s=timerSub;boolean lecture=timerType.equals("lecture");
  menu(timerSub+" "+mode(timerType)+" 종료",lecture?new String[]{"강의 완료 · 복습 등록","다른 일로 종료"}:new String[]{"집중 종료"},i->{stop(false);if(screen.equals("week"))board();else if(!screen.equals("reader"))home();if(i==0&&lecture){if(s.equals(FIN)||s.equals(COST))register(s);else normalForm(s);}});
 }
 void sync(){
  long n=end>0?Math.max(0,(end-System.currentTimeMillis()+999)/1000):duration*60;
  if(clock!=null)clock.setText((screen.equals("home")?"":end>0?"":"시작  ")+Data.pad((int)n/60)+":"+Data.pad((int)n%60));
  if(screen.equals("home")&&routineText!=null){routineText.setText(rhythm());if(resumed&&beacon!=null)beacon.invalidateSelf();}
 }
 boolean resumed;static volatile boolean visible;
 final Runnable tick=new Runnable(){public void run(){
  if(dead)return;
  if(end>0&&System.currentTimeMillis()>=end&&resumed){
   String k=timerKey;long due=end;stop(true);if(screen.equals("home"))home();else if(screen.equals("week"))board();
   FocusAlarm.chime(Study.this,due);
   ask("집중 완료","같은 공부를 계속할까요?","다음 집중",()->{if(end==0){startFocus(k);if(screen.equals("home"))home();else if(screen.equals("week"))board();}});
  }sync();handler.postDelayed(this,1000);
 }};
 boolean bookSubject(){return sub.equals(FIN)||sub.equals(COST);}
 void resume(){if(!timerKey.isEmpty())for(Round a:data.range(null,LocalDate.of(2199,12,31)))if(a.key().equals(timerKey)){openRound(a);return;}if(bookSubject())openLast();else toast("집중 기록 중입니다.");}
 String pendingBook;
 String bookKey(String s,boolean obj){return (s.equals(FIN)?"finance":"cost")+(obj?"Q":"P");}
 String bookLabel(String k){return (k.startsWith("finance")?"재무":"원가")+(k.endsWith("P")?" 패턴교재":" 객관식");}
 File pdf(String k){return file(k+".pdf");}
 void shelf(){pendingRead=-1;autoStart=false;
  base("books");LinearLayout l=scroll(body);LinearLayout shelf=add(l,line(V),F,compact?135:197);shelf.setBackground(new Scene(this,"shelf"));pad(shelf,25,22);label(shelf,"내 교재",26,Color.WHITE);gap(shelf,10);button(row(shelf),"최근 교재 이어보기  ›",soft,()->readBook(prefs.getString("last","costP")));gap(l,12);label(l,"태블릿에 한 번 저장하면 오프라인에서도 열립니다. 재무 패턴과 객관식은 각각 선택하세요.",16,mut);gap(l,18);
  for(String key:new String[]{"financeP","financeQ","costP","costQ"}){
   boolean ready=has(key);
   LinearLayout slot=add(l,panel(),F,W),h=row(slot);fill(h,text(bookLabel(key),19,white,true),1);
   if(ready){button(h,"열기",lav,()->readBook(key));gap(h,10);}
   button(h,ready?"교체":"PDF 선택 후 열기",ready?soft:lav,()->{if(ready)ask("교재 교체","다른 판본은 쪽 연결과 필기 위치가 달라질 수 있어요. 먼저 필기를 백업해 주세요.","파일 선택",()->selectPDF(key));else selectPDF(key);});
   gap(slot,9);label(slot,ready?prefs.getString(key+"name","기본 교재")+"   ·   최근 "+prefs.getInt(key+"page",1)+"쪽":key.startsWith("cost")?(key.endsWith("P")?"패턴 원가 183쪽 기준":"객관식 원가 384쪽 기준"):key.endsWith("P")?"패턴 중급회계 486쪽 기준":"객관식 재무회계 591쪽 기준",15,mut);gap(l,12);
  }
  button(l,"수강 범위 등록",soft,this::registerMenu);
 }
 void readBook(String k){if(end>0&&(!timerSub.equals(k.startsWith("finance")?FIN:COST)||!timerKey.isEmpty())){ask("진행 중인 집중이 있어요.","기존 집중을 종료하고 교재를 열까요?","종료 후 열기",()->{stop(false);readBook(k);});return;}autoStart=false;sub=k.startsWith("finance")?FIN:COST;kind=end>0?timerType:"lecture";review=null;queue=null;idx=0;pat=prefs.getInt(sub+"pat",1);if(pat>100)pat=1;reader(k,prefs.getInt(k+"page",1));}
 void openLast(){readBook(bookKey(sub,false));}
 void selectPDF(String key){pendingBook=key;prefs.edit().putString("pending",key).apply();openFile(1,"application/pdf");}
 void openFile(int code,String mime){try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType(mime).addCategory(Intent.CATEGORY_OPENABLE),code);}catch(Exception e){toast("파일 앱을 열지 못했어요.");}}
 static class Work{
  volatile boolean cancelled=false;volatile InputStream stream;long last=System.currentTimeMillis();
  TextView label,detail;ProgressBar progress;AlertDialog dlg;int phase;
 }
 Work work;
 Work busy(String title){
  Work w=new Work();work=w;LinearLayout box=panel();
  w.label=label(box,"파일 정보를 확인하고 있어요.",18,white);gap(box,15);w.progress=add(box,new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal),F,14);
  w.progress.setIndeterminate(true);gap(box,12);w.detail=label(box,"파일을 여는 중",15,mut);
  w.dlg=new AlertDialog.Builder(this).setTitle(title).setView(box).setCancelable(false).setNegativeButton("취소",(d,i)->{w.cancelled=true;work=null;new Thread(()->{try{if(w.stream!=null)w.stream.close();}catch(Exception ignored){}}).start();toast("취소했어요. 이전 파일은 유지됩니다.");}).show();
  handler.postDelayed(new Runnable(){public void run(){if(work!=w||dead)return;long n=(System.currentTimeMillis()-w.last)/1000;if(n>=6)w.detail.setText(n+"초째 데이터 대기 중 · 연결이 느리면 취소하고 내 파일에서 다시 선택하세요.");handler.postDelayed(this,1000);}},1000);return w;
 }
 void update(Work w,String title,String desc,int progress){
  runOnUiThread(()->{if(w!=work||dead)return;w.last=System.currentTimeMillis();w.label.setText(title);w.detail.setText(desc);w.progress.setIndeterminate(progress<0);if(progress>=0)w.progress.setProgress(progress);});
 }
 void finishWork(Work w,Runnable then){runOnUiThread(()->{if(w!=work||dead)return;work=null;w.dlg.dismiss();then.run();});}
 void fail(Work w,Exception ex){finishWork(w,()->new AlertDialog.Builder(this).setTitle("파일 처리 실패").setMessage("이전 자료는 그대로 있어요.\n"+(ex.getMessage()==null?"파일과 저장 공간을 확인하세요.":ex.getMessage())).setPositiveButton("닫기",null).show());}
 void loadPdf(String key,Uri uri){
  Work w=busy(bookLabel(key)+" 연결");File temp=file("part-"+uid());int want=key.equals("financeP")?486:key.equals("financeQ")?591:key.equals("costP")?183:384;
  io.execute(()->{
   try{
    long size=-1;String name=bookLabel(key);
    try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
     if(c!=null&&c.moveToFirst()){if(!c.isNull(0))name=c.getString(0);if(!c.isNull(1))size=c.getLong(1);}
    }catch(Exception ignored){}
    if(size>0&&size+32*1024*1024L>getFilesDir().getUsableSpace())throw new IOException("저장 공간이 부족해요.");
    update(w,"1 / 3   PDF 저장 중",name,0);
    long total=0,last=0;
    try(InputStream in=getContentResolver().openInputStream(uri);FileOutputStream o=new FileOutputStream(temp)){
     w.stream=in;byte[] b=new byte[262144];int n;
     if(in==null)throw new IOException("선택한 파일을 열 수 없어요.");
     while((n=in.read(b))!=-1){if(w.cancelled||dead)throw new IOException();o.write(b,0,n);total+=n;
      long t=SystemClock.elapsedRealtime();if(t-last>110||total==size){last=t;
       int pct=size>0?(int)Math.min(100,total*100/size):-1;
       update(w,"1 / 3   PDF 저장 중",String.format(Locale.US,"%.1f MB",total/1e6)+(size>0?String.format(Locale.US," / %.1f MB     %d%%",size/1e6,pct):"   ·   전체 용량 확인 중"),pct);}
     }o.getFD().sync();
    }
    if(size>=0&&total!=size)throw new IOException("복사가 중단됐어요. 다시 선택하세요.");
    update(w,"2 / 3   PDF 확인 중","암호와 페이지 수를 확인하고 있어요.",-1);int pages;
    try(PdfRenderer renderer=renderer(temp)){
     pages=renderer.getPageCount();if(pages<1)throw new IOException("빈 PDF입니다.");
     if(key.startsWith("finance")&&pages==(want==486?591:486))throw new IOException("다른 재무 교재 같아요. 패턴과 객관식을 확인해 주세요.");
     update(w,"3 / 3   첫 쪽 준비 중",pages+"쪽 · 첫 화면을 그리는 중",-1);
     try(PdfRenderer.Page p=renderer.openPage(0)){Bitmap b=render(p,760);b.recycle();}
    }
    final String display=name;
    runOnUiThread(()->{
     if(w.cancelled||dead||work!=w){temp.delete();return;}
     finishWork(w,()->{
      Runnable commit=()->{
       if(!temp.renameTo(pdf(key))){temp.delete();toast("파일 교체 실패 · 이전 교재 유지");return;}
       prefs.edit().putString(key+"name",display).putInt(key+"page",1).putInt(key+"count",pages).apply();
       cache.evictAll();int dest=pendingRead;pendingRead=-1;if(dest>=0&&review!=null&&queue!=null)jump(dest);else readBook(key);
      };
      if(want>0&&pages!=want)new AlertDialog.Builder(this).setTitle("페이지 수 확인").setMessage("선택한 교재 "+pages+"쪽 · 기준 "+want+"쪽\n판본에 따라 자동 연결이 다를 수 있어요.").setPositiveButton("열기",(d,i)->commit.run()).setNegativeButton("취소",(d,i)->temp.delete()).setOnCancelListener(d->temp.delete()).show();else commit.run();
     });
    });
   }catch(Exception|OutOfMemoryError e){temp.delete();fail(w,e instanceof Exception?(Exception)e:new IOException("메모리가 부족해요."));}
  });
 }
 PdfRenderer renderer(File f)throws IOException{ParcelFileDescriptor fd=ParcelFileDescriptor.open(f,ParcelFileDescriptor.MODE_READ_ONLY);try{return new PdfRenderer(fd);}catch(Exception e){fd.close();throw e;}}
 Bitmap render(PdfRenderer.Page p,int width){
  int h=(int)Math.min(2850,Math.max(1,1.0*width*p.getHeight()/p.getWidth()));Bitmap b=Bitmap.createBitmap(width,h,Bitmap.Config.ARGB_8888);b.eraseColor(Color.WHITE);p.render(b,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);return b;
 }
 android.util.LruCache<String,Bitmap> cache=new android.util.LruCache<String,Bitmap>(3);
 String key;int page,pat=1,idx,requested;Paper paper;List<Q> queue;TextView pageLabel,loadLabel,penLabel,lockLabel;
 boolean objective(){return key.endsWith("Q");}
 void openRound(Round a){if(a.f==null){normalFocus(a);return;}
  List<Q> qs=data.queue(a);if(qs.isEmpty()){ask("자동으로 열 문항이 없어요.","등록된 패턴이나 이전 채점을 확인하세요.","주간 보기",()->{week=a.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey=a.key();board();});return;}
  if(end>0&&!a.key().equals(timerKey)){ask("다른 집중 진행 중","현재 집중을 종료하고 이 복습으로 바꿀까요?","바꾸기",()->{stop(false);openRound(a);});return;}
  autoStart=end==0;kind="review";sub=a.sub();review=a;queue=qs;int next=0;while(next<qs.size()&&!data.grade(a,qs.get(next),a.day()).isEmpty())next++;jump(next<qs.size()?next:0);
 }
 void jump(int index){
  if(index<0||index>=queue.size()){batch();return;}
  if(end>0&&!timerKey.equals(review.key())){ask("집중 전환","현재 집중을 끝내고 복습할까요?","전환",()->{stop(false);autoStart=true;jump(index);});return;}
  sub=review.sub();kind="review";Q q=queue.get(index);String dest=bookKey(sub,q.obj());pendingRead=-1;if(!has(dest)){pendingRead=index;missing(dest);return;}
  idx=index;pat=q.n;reader(dest,q.page);
 }
 boolean has(String k){if(pdf(k).exists())return true;if(!k.startsWith("cost"))return false;try(InputStream in=getAssets().open(k.endsWith("P")?"cost17.pdf":"ob18.pdf")){return true;}catch(IOException e){return false;}}
 void missing(String k){ask("교재를 연결해 주세요.",bookLabel(k)+" 파일을 선택하면 저장 진행률을 볼 수 있어요.","교재 선택",()->selectPDF(k));}
 boolean target(){if(page!=requested||review==null)return false;Q q=queue.get(idx);return q.obj()==objective()&&q.n==pat&&q.page==page;}
 boolean fullscreen;
 void reader(String k,int pg){
  if(!has(k)){missing(k);return;}page=0;key=k;base("reader");paper=new Paper(this,this::turn);paper.position=()->Continuation.remember(this);paper.locked=prefs.getBoolean("lock",false);paper.zoom=paper.locked?prefs.getFloat("zoom",1):1;paper.permanent=review==null||!targetFor(pg);
  LinearLayout bar=rail(body);button(bar,"‹ 공부방",0,this::home);patternLabel=button(bar,sub+" "+(review==null?(kind.equals("review")?"자습":"강의"):"복습 Day "+review.day())+" · "+Data.pad(pat)+" ▾",soft,this::patterns);
  clock=button(bar,"",0,this::timerActions);clock.setTextColor(review==null?blue:mint);button(bar,"종료",soft,()->{if(end>0)timerActions();else if(review!=null)board();else register(sub);});
  button(bar,"‹",0,()->turn(-1));pageLabel=button(bar,"쪽",0,this::gotoPage);button(bar,"›",0,()->turn(1));
  LinearLayout tools=rail(body);penLabel=button(tools,paper.permanent?"보관 펜":"풀이 펜",soft,this::penMenu);
  button(tools,"형광",0,()->{if(paper.tool==1)paper.straight=!paper.straight;paper.tool=1;toast(paper.straight?"직선 형광펜 · 다시 누르면 자유선":"자유선 형광펜");});
  button(tools,"테이프",0,()->{paper.tool=2;toast("가린 곳을 손가락으로 누르면 보여요.");});
  button(tools,"지우개",0,()->{paper.tool=paper.tool==3?4:3;toast(paper.tool==3?"영역 지우개":"획 지우개");});
  button(tools,"↶",0,()->paper.undo(false));button(tools,"↷",0,()->paper.undo(true));lockLabel=button(tools,paper.locked?"🔒":"🔓",0,()->{paper.locked=!paper.locked;prefs.edit().putBoolean("lock",paper.locked).putFloat("zoom",paper.zoom).apply();lockLabel.setText(paper.locked?"🔒":"🔓");toast(paper.locked?"배율 고정 · 두 손가락으로 이동":"배율 고정 해제");});
  button(tools,"풀이 지우기",soft,()->{if(page==requested&&page>0)paper.wipe();});
  button(tools,"풀이 복구",0,()->{if(page==requested&&page>0)paper.recover();});
  FrameLayout stage=fill(body,new FrameLayout(this),1);stage.addView(paper);loadLabel=text("첫 쪽 준비 중…",17,white,true);loadLabel.setGravity(Gravity.CENTER);loadLabel.setBackgroundColor(0xdd171926);stage.addView(loadLabel);
  LinearLayout bottom=rail(body);button(bottom,"이론",0,()->theory(pat));button(bottom,"예제",0,()->exercise(false));
  if(review!=null){
   button(bottom,"객관식",0,()->exercise(true));Q q=queue.get(idx);button(bottom,q.text()+" ▾",soft,this::batch);
   for(String m:new String[]{"○","△","×","—"})button(bottom,m,data.grade(review,q,review.day()).equals(m)?lav:0,()->{if(review.done()){toast("완료한 회차입니다.");return;}if(!target()){toast("선택한 문항으로 돌아가세요.");return;}score(q,m);for(int i=4;i<8;i++){TextView v=(TextView)bottom.getChildAt(i);boolean on=m.contentEquals(v.getText());v.setBackground(shape(on?lav:0,12));v.setTextColor(on?bg:white);}});
   button(bottom,idx+1<queue.size()?"다음 ›":"모아 채점",lav,()->{if(!target())jump(idx);else jump(idx+1);});
  }else{button(bottom,"수강 등록",soft,()->register(sub));button(bottom,"다음 패턴 ›",lav,()->theory(pat+1));}
  if(review!=null)button(tools,"복습 기록",soft,()->reviewLog(review));button(tools,"GPT 질문 ↗",soft,this::question);
  View strip=(View)bar.getParent();strip.setVisibility(fullscreen?8:0);
  TextView full=button(tools,fullscreen?"기본 화면":"전체화면",0,()->{});
  full.setOnClickListener(v->{fullscreen=!fullscreen;strip.setVisibility(fullscreen?8:0);frame.setSystemUiVisibility(fullscreen?5894:0);full.setText(fullscreen?"기본 화면":"전체화면");});
  if(fullscreen)frame.setSystemUiVisibility(5894);
  sync();load(pg);
 }
 boolean targetFor(int pg){return review!=null&&queue.get(idx).obj()==objective()&&queue.get(idx).page==pg;}
 void penMenu(){
  if(paper.tool!=0){paper.tool=0;toast(paper.permanent?"보관 펜":"풀이 펜");return;}
  menu("펜",new String[]{"보관 펜","풀이 펜","검정","파랑","빨강"},i->{if(i<2)paper.permanent=i==0;else paper.ink=new int[]{0xff191b25,0xff2356de,0xffd03b49}[i-2];penLabel.setText(paper.permanent?"보관 펜":"풀이 펜");});
 }
 void patterns(){int n=(sub.equals(FIN)?70:35);String[] opts=new String[n];for(int i=1;i<=n;i++)opts[i-1]=Data.pad(i)+"   "+data.pattern(sub,i).optString("title");menu("패턴 선택",opts,i->theory(i+1));}
 void theory(int n){if(n>100){toast("별도 논점은 객관식 교재에서 확인하세요.");return;}JSONObject c=data.pattern(sub,n);if(c==null){toast("마지막 패턴입니다.");return;}pat=n;reader(bookKey(sub,false),c.optJSONArray("pages").optInt(0));}
 void exercise(boolean o){
  if(pat>100){toast("별도 논점은 객관식만 있어요.");return;}if(review==null){reader(bookKey(sub,false),data.pattern(sub,pat).optJSONArray("pages").optInt(1));return;}
  for(int i=0;i<queue.size();i++)if(queue.get(i).n==pat&&queue.get(i).obj()==o){jump(i);return;}toast("이 회차의 대상 문항이 없어요.");
 }
 void score(Q q,String m){try{if(review.done()){toast("완료된 회차예요.");return;}data.mark(review,q,m);save();}catch(Exception e){toast("결과 저장 실패");}}
 void batch(){
  Round a=review;List<Q> tasks=queue;boolean fromBoard=screen.equals("week");
  LinearLayout wrap=panel(),head=row(wrap);
  AlertDialog dialog=new AlertDialog.Builder(this).setView(wrap).create();
  fill(head,text(a.title()+"    ·    Day "+a.day(),21,white,true),1);
  button(head,"×",0,dialog::dismiss).setContentDescription("닫기");
  TextView status=label(wrap,"",16,mut);
  Runnable count=()->{int n=0;for(Q q:tasks)if(!data.grade(a,q,a.day()).isEmpty())n++;status.setText(n+" / "+tasks.size()+" 문항 기록    ·    "+(a.done()?"완료한 회차":"채점하면 바로 저장돼요"));};count.run();
  gap(wrap,12);ScrollView sv=new ScrollView(this);LinearLayout c=line(V);sv.addView(c);add(wrap,sv,F,Math.max(110,getResources().getConfiguration().screenHeightDp-310));
  int last=-1;boolean[] leaving={false};
  for(Q q:tasks){
   if(last!=q.n){gap(c,10);TextView name=label(c,patternTitle(a,q),17,lav);pad(name,12,12);name.setBackground(shape(soft,8));last=q.n;}
   int n=tasks.indexOf(q);LinearLayout r=add(c,line(H),F,56);TextView open=fill(r,btn(q.text()+"   ›",0,()->{leaving[0]=true;dialog.dismiss();if(fromBoard)openAt(a,tasks,n);else jump(n);}),1);open.setGravity(Gravity.CENTER_VERTICAL);
   for(String m:new String[]{"○","△","×","—"}){
    TextView b=add(r,btn(m,data.grade(a,q,a.day()).equals(m)?lav:0,()->{
     if(a.done())return;score(q,m);count.run();
     for(int j=1;j<5;j++){TextView t=(TextView)r.getChildAt(j);boolean on=data.grade(a,q,a.day()).contentEquals(t.getText());t.setBackground(shape(on?lav:0,12));t.setTextColor(on?bg:white);}
    }),compact?48:78,48);b.setTextSize(20);pad(b,0,0);b.setContentDescription(q.text()+" "+m);
   }
   add(c,new View(this),F,1).setBackgroundColor(soft);
  }
  gap(wrap,12);LinearLayout foot=row(wrap);button(foot,"닫기",soft,dialog::dismiss);grow(foot);
  if(!a.done())button(foot,"복습 완료",lav,()->{dialog.dismiss();finishReview(a);});
  dialog.setOnDismissListener(d->{if(fromBoard&&!leaving[0]&&screen.equals("week")&&!dead){pickKey=a.key();board();}});
  dialog.show();Window win=dialog.getWindow();win.setBackgroundDrawable(shape(card,20));win.setLayout(Math.min(dp(670),getResources().getDisplayMetrics().widthPixels-dp(24)),W);
 }
 void gotoPage(){EditText e=new EditText(this);e.setInputType(InputType.TYPE_CLASS_NUMBER);e.setHint("PDF 쪽 번호");new AlertDialog.Builder(this).setTitle("쪽 이동").setView(e).setPositiveButton("이동",(d,i)->{try{load(Integer.parseInt(e.getText().toString()));}catch(Exception ex){toast("번호를 확인하세요.");}}).show();}
 void turn(int delta){load(Math.max(1,requested+delta));}
 volatile int generation;volatile int pages;
 void bindPage(String k,int pg,int count,Bitmap result){
       if(!paper.flush()){requested=page;loadLabel.setVisibility(8);pageLabel.setText(page+" / "+count);return;}
       page=pg;pages=count;
       if(!objective()&&review==null)for(int j=1;j<=(sub.equals(FIN)?70:35);j++)if(data.pattern(sub,j).optJSONArray("pages").optInt(0)<=pg)pat=j;
       paper.bind(result,file("ink-"+k+"-"+pg));if(review!=null){paper.permanent=!targetFor(pg);penLabel.setText(paper.permanent?"보관 펜":"풀이 펜");}loadLabel.setVisibility(8);pageLabel.setText(pg+" / "+count);
       if(restoringPage==pg){
        paper.zoom=prefs.getFloat("openZoom",1f);
        paper.relativeX=prefs.getFloat("openX",0);paper.relativeY=prefs.getFloat("openY",0);
        restoringPage=0;
       }
       Continuation.remember(this);
       prefs.edit().putString("last",k).putInt(k+"page",pg).putInt(sub+"pat",pat).apply();
       if(autoStart&&review!=null&&!review.done()&&end==0&&target())startFocus(review.key());autoStart=false;patternLabel.setText(sub+" "+(review==null?(kind.equals("review")?"자습":"강의"):"복습 Day "+review.day())+" · "+Data.pad(pat)+" ▾");
 }
 void load(int pg){
  if(pg<1)return;loadLabel.setClickable(true);
  int ticket=++generation,screenId=epoch;String k=key;requested=pg;loadLabel.setVisibility(0);loadLabel.setText(bookLabel(k)+" · "+pg+"쪽 준비 중…");pageLabel.setText(pg+"쪽");
  Bitmap ready=cache.get(k+":"+pg);int known=prefs.getInt(k+"count",0);
  boolean cached=ready!=null&&pg<=known;
  if(cached){bindPage(k,pg,known,ready);if(pg==known||cache.get(k+":"+(pg+1))!=null)return;}
  File path=pdf(k);
  io.execute(()->{
   try{
    if(generation!=ticket)return;
    if(!path.exists()){
     String asset=k.endsWith("P")?"cost17.pdf":"ob18.pdf";File tmp=file(k+".tmp");
     try(InputStream in=getAssets().open(asset);FileOutputStream out=new FileOutputStream(tmp)){byte[] buf=new byte[262144];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);}
     if(!tmp.renameTo(path))throw new IOException("저장 공간을 확인하세요.");
    }
    try(PdfRenderer renderer=renderer(path)){
     int count=renderer.getPageCount();if(pg>count)throw new IOException("마지막 쪽은 "+count+"쪽입니다.");
     prefs.edit().putInt(k+"count",count).apply();
     for(int n:new int[]{pg,pg+1}){
      if(cached&&n==pg)continue;
      if(n>count||generation!=ticket||screenId!=epoch||dead)return;
      String id=k+":"+n;Bitmap bm=cache.get(id);
      if(bm==null)try(PdfRenderer.Page p=renderer.openPage(n-1)){bm=render(p,1650);cache.put(id,bm);}
      if(n!=pg)continue;final Bitmap result=bm;
      runOnUiThread(()->{if(ticket!=generation||screenId!=epoch||dead)return;
       bindPage(k,pg,count,result);
      });
     }
    }
   }catch(Exception|OutOfMemoryError ex){if(cached)return;runOnUiThread(()->{if(page==pg&&paper.image!=null)return;if(ticket!=generation||screenId!=epoch||dead)return;requested=page;loadLabel.setVisibility(paper.image==null?0:8);loadLabel.setText("이 쪽을 열지 못했어요. 위에서 쪽을 선택하세요.");pageLabel.setText(page+"쪽");toast("PDF 열기 실패 · "+ex.getMessage());});}
  });
 }
 JSONObject cfg(){try{return new JSONObject(prefs.getString("recovery37","{}"));}catch(Exception e){return obj();}}
 void evaluate(String trigger){
  Continuity engine=new Continuity(data);LocalDateTime now=LocalDateTime.now();
  JSONObject event=engine.detect(now,trigger,cfg());
  if(event!=null)toast("회복지원에 기록했어요 · "+Continuity.name(event.optJSONArray("items").optJSONObject(0).optString("rule")));
  if(trigger.equals("study"))engine.timeline(now.toLocalDate());
 }
 void rules(){
  JSONObject cfg=cfg();String[] keys={"enabled","wake","sleep","meal","study"};
  LinearLayout box=panel();for(String key:keys){
   CheckBox c=add(box,new CheckBox(this),F,44);c.setText(key.equals("enabled")?"회복지원 자동 감지":Continuity.name(key));c.setChecked(cfg.optBoolean(key,true));c.setOnCheckedChangeListener((v,on)->set(cfg,key,on));
  }
  EditText wake=entry(box,"기상 기준",cfg.optString("wakeLimit","09:00")),sleep=entry(box,"최소 수면 (분)",cfg.optString("sleepMin","420")),limit=entry(box,"연속 복습 (분)",cfg.optString("studyMin","180")),gap=entry(box,"연속 기록을 끊는 간격 (분)",cfg.optString("gapMin","120"));
  ScrollView scroll=new ScrollView(this);scroll.addView(box);
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle("회복지원 설정").setView(scroll).setPositiveButton("저장",null).setNegativeButton("취소",null).create();dlg.show();
  dlg.getButton(-1).setOnClickListener(v->{try{LocalTime t=LocalTime.parse(val(wake));set(cfg,"wakeLimit",t.toString().substring(0,5));
    int i=0;for(EditText e:new EditText[]{sleep,limit,gap}){int min=Integer.parseInt(val(e));if(min<1||min>1440)throw new Exception();set(cfg,new String[]{"sleepMin","studyMin","gapMin"}[i++],min);}
    prefs.edit().putString("recovery37",cfg.toString()).apply();dlg.dismiss();recovery();
   }catch(Exception er){toast("시각은 09:00 형식, 시간은 1~1440분으로 입력하세요.");}});
 }
 String val(EditText e){return e.getText().toString().trim();}
 EditText entry(LinearLayout l,String name,String value){label(l,name,14,mut);EditText e=add(l,new EditText(this),F,W);e.setSingleLine();e.setTextColor(white);e.setText(value);return e;}
 void manualGuide(String title,String hint,int i){
  new Continuity(data).event(LocalDateTime.now(),new JSONArray(),new String[]{"unknown","delay","unexpected"}[i]);save();
  ask(title,hint,"한 줄 남기기",this::jot);
 }
 void events(LinearLayout l){
  LinearLayout eh=row(l);fill(eh,text("최근 회복 기록",20,white,true),1);button(eh,"자동 감지 기준",soft,this::rules);
  JSONObject support=data.root.optJSONObject("recoverySupport");if(support==null)return;
  List<JSONObject> events=list(support.optJSONArray("events"));Collections.reverse(events);gap(l,8);
  for(JSONObject event:events){
   List<JSONObject> items=list(event.optJSONArray("items"));
   StringBuilder titles=new StringBuilder();for(JSONObject item:items)titles.append("   "+Continuity.name(item.optString("rule")));
   String rule=items.isEmpty()?"manual":items.get(0).optString("rule");
   String tip=rule.equals("study")?"같은 과목을 오래 복습했어요. 지금 문항을 표시하고 다음 과목을 확인해요.":rule.equals("wake")?"지금 할 한 가지를 정하고 남은 시간부터 시작해요.":rule.equals("sleep")?"이번에는 짧은 복습 한 건부터 골라요.":rule.equals("meal")?"다음 식사는 평소 식단으로 돌아가고, 지금은 교재를 펼쳐요.":"마지막으로 풀던 문항부터 다시 시작해요.";
   TextView eventLine=button(l,event.optString("date")+"   "+event.optString("localTime")+(items.isEmpty()?"   직접 시작":titles.toString())+(event.optBoolean("opened")?"  ✓":""),0,()->{set(event,"opened",true);new Continuity(data).timeline(today());save();ask("회복지원",tip,"공부 이어가기",()->{if(end>0)resume();else home();});});eventLine.setGravity(Gravity.CENTER_VERTICAL);
  }
 }
 void holidays(){
  if(end>0){toast("집중 종료 후 일정을 변경할 수 있어요.");return;}
  Continuity engine=new Continuity(data);YearMonth month=YearMonth.from(today());
  LinearLayout box=panel();label(box,"휴가 관리",23,white);gap(box,10);
  label(box,"이번 달   "+engine.used(month,false)+" / 4일       긴급   "+engine.used(month,true)+" / 2회",17,lav);gap(box,20);
  LinearLayout opts=compact?box:row(box);String[] actions={"사전 예약","오늘 긴급휴가","오늘 병가 · 한도 제외"};
  for(int j=0;j<3;j++){int kind=j;button(opts,actions[j],soft,()->{
   if(kind>0){planDay(today(),today(),kind);return;}
   pickDate(today().plusDays(1),"시작일",a->pickDate(a,"마지막 날",b->planDay(a,b,0)));
  });gap(opts,7);}gap(box,20);label(box,"휴가 내역",18,white);gap(box,10);
  for(JSONObject v:list(data.vacations)){
   String a=v.optString("startDate",v.optString("date")),b=v.optString("endDate",a);
   boolean can=v.has("reviewMoves")&&a.compareTo(today().toString())>=0;
   TextView lineItem=button(box,a+(b.equals(a)?"":" ~ "+b)+"  "+v.optString("reason","휴가")+(can?"   취소 ›":""),0,()->{
    if(can)ask("예약 취소","수동으로 옮겼거나 끝낸 회차는 유지해요.","취소 확정",()->{if(end==0&&find(data.vacations,v.optString("id"))==v){int n=engine.apply(v,true);save();recreate();toast(n+"건을 복원했어요.");}});
    else toast("지난 휴가 또는 이동 내역이 없는 이전 기록이에요.");
   });lineItem.setGravity(Gravity.CENTER_VERTICAL);add(box,new View(this),F,1).setBackgroundColor(soft);
  }
  ScrollView sc=new ScrollView(this);sc.addView(box);AlertDialog dlg=new AlertDialog.Builder(this).setView(sc).create();gap(box,14);button(box,"닫기",soft,dlg::dismiss);dlg.show();dlg.getWindow().setBackgroundDrawable(shape(0,16));dlg.getWindow().setLayout(Math.min(dp(630),getResources().getDisplayMetrics().widthPixels-dp(25)),W);
 }
 void pickDate(LocalDate first,String title,java.util.function.Consumer<LocalDate> fn){
  DatePickerDialog dialog=new DatePickerDialog(this,(v,y,m,d)->fn.accept(LocalDate.of(y,m+1,d)),first.getYear(),first.getMonthValue()-1,first.getDayOfMonth());dialog.setTitle(title);dialog.show();
 }
 void planDay(LocalDate a,LocalDate b,int kind){
  try{Continuity engine=new Continuity(data);JSONObject plan=engine.plan(a,b,kind,LocalDateTime.now());int count=plan.optJSONArray("reviewMoves").length();
   ask(ds(a)+(a.equals(b)?"":" ~ "+ds(b)), "시작일 이후 미완료 복습 "+count+"건을 "+plan.optInt("days")+"일씩 미뤄요. 다른 휴가와 겹치면 다음 가능한 날짜로 옮겨요.","등록",()->{
    try{JSONObject check=engine.plan(a,b,kind,LocalDateTime.now());engine.apply(check,false);save();recreate();}catch(Exception e){toast(e.getMessage());}
   });
  }catch(Exception e){toast(e.getMessage());}
 }
 JSONArray array(String field){try{return new JSONArray(data.root.isNull(field)?"[]":data.root.getString(field));}catch(Exception e){throw new IllegalArgumentException("목록을 읽을 수 없어요.");}}
 void recordsMenu(){menu("기록 관리",new String[]{"오늘의 퀘스트","시험 D-day","과목 관리","이전 일기","날짜별 학습 기록","휴가 관리"},i->{if(i<4)manage(i);else if(i==4)pickDate(today(),"학습 기록",this::showDay);else holidays();});}
 int tint(String name,int fallback){
  try{return Color.parseColor(data.root.getJSONObject("subjectColors").getString(name));}catch(Exception e){return fallback;}
 }
 void adjustSubject(JSONArray a,int pos,Runnable commit){
  String name=a.optString(pos);
  menu(name,new String[]{"앞으로","뒤로","색상 선택","과목 빼기"},i->{
   if(i<2){int other=pos+(i==0?-1:1);if(other<0||other>=a.length())return;try{a.put(pos,a.get(other));a.put(other,name);commit.run();}catch(Exception ignored){}}
   else if(i==2)menu("과목 색상",new String[]{"민트","하늘","보라","주황","분홍","기본"},n->{JSONObject c=child(data.root,"subjectColors");if(n==5)c.remove(name);else set(c,name,new String[]{"#80dbc9","#87c6fc","#c4aff9","#f7b464","#ff9fc9"}[n]);commit.run();});
   else if(FIN.equals(name)||COST.equals(name))toast("교재 연결 과목이에요.");
   else ask("과목을 뺄까요?","등록한 수강과 학습 기록은 남아요.","빼기",()->{a.remove(pos);commit.run();});
  });
 }
 void redistribute(){
  menu("복습 일정 재배치",new String[]{"밀린 회차만 분산","미완료 전체 · 간격 재계산"},i->menu("하루 배치 기준",new String[]{"2건","3건","4건","6건"},j->{
   try{
    Map<Round,LocalDate> plan=new Records(data).plan(today(),i==1,new int[]{2,3,4,6}[j]);
    if(plan.isEmpty()){toast("바뀌는 일정이 없어요.");return;}
    StringBuilder s=new StringBuilder(i==1?"직접 이동한 미래 일정도 바뀔 수 있어요.\n":"기존 미래 일정은 유지해요.\n");
    for(Map.Entry<Round,LocalDate> e:plan.entrySet()){Round a=e.getKey();s.append("\n"+a.title()+" Day "+a.day()+"   "+ds(a.date())+" → "+ds(e.getValue()));}
    ask(plan.size()+"건 이동 미리보기",s.toString(),"확정",()->{
     if(end>0){toast("집중을 끝낸 후 적용하세요.");return;}
     try{write(file("study.previous"),data.pack());}catch(Exception ex){toast("이전 기록 보관 실패");return;}
     for(Map.Entry<Round,LocalDate> e:plan.entrySet()){Round a=e.getKey();if(!a.r.has("scheduledDate"))set(a.r,"scheduledDate",a.date().toString());set(a.r,"targetDate",e.getValue().toString());}
     save();thisWeek();pickKey="";board();
    });
   }catch(Exception ex){toast("날짜를 확인할 수 없어 변경하지 않았어요.");}
  }));
 }
 void resetCycle(Round a){
  if(end>0||a.done()){toast("진행 중이거나 완료된 회차예요.");return;}
  menu("복습 시간 초기화",new String[]{"복습 타이머만","이번 타이머와 연결된 집중 기록도 삭제"},i->ask("초기화할까요?",a.title()+" Day "+a.day()+(i==1?" · 집중 기록 포함":" · 공부 시간 유지"),"확인",()->{
   try{write(file("study.previous"),data.pack());new Records(data).reset(a,i==1);save();focusBoard(a);}catch(Exception e){toast("기록을 확인하세요.");}
  }));
 }
 void manage(int mode){
  String field=new String[]{"customQuests","ddays","subjects","diary"}[mode];String[] names={"퀘스트","D-day","과목","일기"};
  try{
   JSONArray entries=array(field);JSONObject quests=new JSONObject(data.root.isNull("quests")?"{}":data.root.getString("quests"));String day=today().toString();
   JSONArray tasks=quests.has(day)?quests.getJSONArray(day):new JSONArray(entries.toString());if(mode==0)set(quests,day,tasks);
   LinearLayout box=panel();ScrollView sc=new ScrollView(this);sc.addView(box);AlertDialog dlg=new AlertDialog.Builder(this).setView(sc).setTitle(names[mode]).setNegativeButton("닫기",null).create();
   EditText title=entry(box,names[mode]+" 입력","");Runnable commit=()->{set(data.root,field,entries.toString());if(mode==0)set(data.root,"quests",quests.toString());if(mode==2)set(data.root,"subjectOrder",entries);save();dlg.dismiss();manage(mode);};
   button(box,"＋ 추가",lav,()->{String value=val(title);if(value.isEmpty())return;
    if(mode==0){JSONObject q=obj("id",uid(),"title",value,"description","","type","custom","isCompleted",false,"skippedReason","");entries.put(q);tasks.put(obj("id",q.optString("id"),"title",value,"description","","type","custom","isCompleted",false,"skippedReason",""));}
    if(mode==1){pickDate(today(),"목표 날짜",d->{entries.put(obj("id",uid(),"label",value,"targetDate",d.toString()));commit.run();});return;}
    if(mode==2){for(int i=0;i<entries.length();i++)if(entries.optString(i).equals(value)){toast("등록된 과목이에요.");return;}entries.put(value);new Records(data).addSubject(value);}
    if(mode==3)entries.put(obj("id",uid(),"dateStr",day,"timestamp",System.currentTimeMillis(),"content",value,"feedback",""));commit.run();
   });
   JSONArray visible=mode==0?tasks:entries;
   for(int j=0;j<visible.length();j++){
    int index=mode==3?visible.length()-1-j:j;JSONObject item=visible.optJSONObject(index);
    if(mode==0){if(item==null)continue;CheckBox check=add(box,new CheckBox(this),F,W);check.setTextColor(white);check.setText(item.optString("title"));check.setChecked(item.optBoolean("isCompleted"));check.setOnCheckedChangeListener((b,on)->{set(item,"isCompleted",on);set(data.root,"quests",quests.toString());save();});continue;}
    String s=visible.optString(index);
    if(mode==1&&item!=null){long n=LocalDate.parse(item.optString("targetDate")).toEpochDay()-today().toEpochDay();s=item.optString("label")+"   "+(n==0?"D-DAY":n>0?"D-"+n:"D+"+(-n))+"   "+item.optString("targetDate");}
    if(mode==3&&item!=null){label(box,item.optString("dateStr")+"   "+item.optString("content"),16,white);gap(box,14);continue;}
    if(mode==2){String subject=s;button(box,subject+"    ›",0,()->adjustSubject(entries,index,commit)).setTextColor(tint(subject,white));continue;}String name=s;button(box,name+"    −",0,()->ask("목록에서 뺄까요?",name+"의 과거 학습 기록은 남아요.","빼기",()->{entries.remove(index);commit.run();}));
   }dlg.show();
  }catch(Exception e){toast("목록 형식을 확인하세요. 원본을 유지합니다.");}
 }
 JSONObject localWidths(JSONObject payload)throws Exception{
  String[] tag=payload.getString("key").split(":",3);
  if(tag.length!=3||!(FIN.equals(tag[1])||COST.equals(tag[1])))throw new IOException("필기 과목을 확인하세요.");
  JSONObject dims=new JSONObject(),sheets=payload.getJSONObject("db").getJSONObject("sheets");
  String[] ids=tag[2].split("/");
  for(int slot=0;slot<Math.min(ids.length,2);slot++){
   String key=(FIN.equals(tag[1])?"finance":"cost")+(slot==0?"P":"Q");
   File f=pdf(key);
   if(!f.isFile()||!String.valueOf(f.length()).equals(ids[slot].substring(ids[slot].lastIndexOf('-')+1)))continue;
   try(PdfRenderer doc=renderer(f)){
    JSONArray widths=new JSONArray();
    for(int i=0;i<doc.getPageCount();i++){
     if(!sheets.has(slot+"-"+(i+1))){widths.put(0);continue;}
     try(PdfRenderer.Page page=doc.openPage(i)){widths.put(Math.max(1,page.getWidth()));}
    }
    dims.put(key+":"+f.length(),widths);
   }
  }
  return dims;
 }
 void ink22(Uri u){
  Work w=busy("이전 필기 확인");io.execute(()->{try{
   w.stream=getContentResolver().openInputStream(u);
   JSONObject payload=new JSONObject(read(w.stream)); Legacy legacy=new Legacy(payload,localWidths(payload),data,getFilesDir());
   finishWork(w,()->ask(legacy.subject+" 필기 가져오기","새 필기 "+legacy.files.size()+"쪽 · 객관식 "+legacy.marks+"건\n건너뛴 쪽 "+legacy.skipped+"개 (이미 필기한 쪽, 복습표 또는 판본 불일치)\n기존 PDF를 먼저 연결하세요. 쪽 너비 반올림으로 필기 위치에 미세한 차이가 날 수 있어요. 선 굵기와 테이프 모양은 달라질 수 있어요.","추가",()->{
     Work apply=busy("필기 추가 중");apply.dlg.getButton(-2).setVisibility(8);
     io.execute(()->{try{legacy.install(getFilesDir(),data);write(file("study"),data.pack());finishWork(apply,()->toast("필기를 추가했어요."));}catch(Exception e){fail(apply,e);}});
   }));
  }catch(Exception e){fail(w,new IOException("InkLab JSON과 해당 교재를 확인하세요."));}});
 }
 void receiveNote(Uri uri){
  Work w=busy("분석 결과 확인");io.execute(()->{try{
   w.stream=getContentResolver().openInputStream(uri);JSONObject note=new JSONObject(read(w.stream));
   String type=note.getString("kind"),text=note.getString("text");if(text.length()>12000||text.trim().isEmpty())throw new IOException();
   String title;
   if(type.equals("analysis")){
    LocalDate first=LocalDate.parse(note.getString("start")),last=LocalDate.parse(note.getString("end"));if(first.isAfter(last))throw new IOException();title=first+" ~ "+last;
   }else if(type.equals("release")&&note.getString("releaseVersion").length()<=80)title="업데이트 · "+note.getString("releaseVersion");
   else throw new IOException();
   finishWork(w,()->{prefs.edit().putString("pc-"+type,text).putString("pc-title-"+type,title).apply();lastNote(type);});
  }catch(Exception e){finishWork(w,()->toast("PC에서 저장한 결과 JSON을 선택하세요."));}});
 }
 void lastNote(String type){
  String text=prefs.getString("pc-"+type,"");if(text.isEmpty()){toast("아직 받은 결과가 없어요.");return;}
  new AlertDialog.Builder(this).setTitle(prefs.getString("pc-title-"+type,"PC")).setMessage(text).setPositiveButton("닫기",null).setNeutralButton("삭제",(d,i)->ask("저장한 결과를 지울까요?","학습 기록은 그대로 유지해요.","삭제",()->prefs.edit().remove("pc-"+type).remove("pc-title-"+type).apply())).show();
 }
 void transferDir(){
  String tree=prefs.getString("outbox","");
  if(tree.isEmpty()){chooseDir();return;}
  try{
   Uri folder=Uri.parse(tree);String key=android.provider.DocumentsContract.getTreeDocumentId(folder);
   Uri dir=android.provider.DocumentsContract.buildDocumentUriUsingTree(folder,key);
   String js=data.pack();Work w=busy("PC용 사본 저장 중");io.execute(()->{
    Uri target=null;
    try{
     target=android.provider.DocumentsContract.createDocument(getContentResolver(),dir,"application/json","human-os-backup-"+today()+"-"+System.currentTimeMillis()+".json");
     if(target==null)throw new IOException();
     try(OutputStream out=getContentResolver().openOutputStream(target,"wt")){out.write(js.getBytes(StandardCharsets.UTF_8));}
     if(!js.equals(read(getContentResolver().openInputStream(target))))throw new IOException();
     finishWork(w,()->toast("새 JSON 사본을 저장하고 내용을 확인했어요."));
    }catch(Exception e){finishWork(w,()->ask("사본을 확인하지 못했어요.","기기 원본은 유지돼요. 지정 폴더의 접근 권한과 공간을 확인하세요.","폴더 변경",this::chooseDir));}
   });
  }catch(Exception e){chooseDir();}
 }
 void chooseDir(){try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(67),9);}catch(Exception e){toast("폴더 선택을 지원하지 않아요. JSON 내보내기를 사용하세요.");}}
 void editLife(LocalDate date){
  String key=date.toString();JSONObject log=data.logs.optJSONObject(key);if(log==null)log=obj();
  LinearLayout form=panel();ScrollView sv=new ScrollView(this);sv.addView(form);
  EditText note=entry(form,"일기",log.optString("diary",log.optString("note","")));
  note.setSingleLine(false);note.setMinLines(3);
  String[] levels={"high","mid","low",""};String[] names={"상","중","하","기록 안 함"};int[] which={Arrays.asList(levels).indexOf(log.optString("satisfaction",""))};if(which[0]<0)which[0]=3;
  TextView sat=button(form,"만족도 · "+names[which[0]],soft,()->{});sat.setOnClickListener(v->menu("만족도",names,i->{which[0]=i;sat.setText("만족도 · "+names[i]);}));
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle(ds(date)).setView(sv).setNegativeButton("닫기",null).setPositiveButton("일기 저장",(d,i)->{
   JSONObject o=child(data.logs,key);set(o,"note",val(note));set(o,"diary",val(note));set(o,"satisfaction",which[0]==3?null:levels[which[0]]);set(o,"updatedAt",System.currentTimeMillis());save();
  }).create();
  try{JSONObject meals=new JSONObject(data.root.getString("meals"));JSONArray m=meals.optJSONArray(key);
   for(int i=0;m!=null&&i<m.length();i++){int n=i;JSONObject o=m.getJSONObject(i);
    button(form,o.optString("startTime")+" – "+o.optString("endTime")+"   "+o.optString("menu")+"   수정",0,()->{
     LinearLayout box=panel();EditText start=entry(box,"시작",o.optString("startTime")),stop=entry(box,"종료",o.optString("endTime")),food=entry(box,"메뉴",o.optString("menu"));
     Runnable apply=()->{set(data.root,"meals",meals.toString());save();dlg.dismiss();showDay(date);};
     new AlertDialog.Builder(this).setView(box).setNegativeButton("닫기",null).setNeutralButton("삭제",(d,j)->ask("식사 삭제",ds(date)+" "+o.optString("startTime"),"삭제",()->{m.remove(n);apply.run();})).setPositiveButton("저장",(d,j)->{try{
      long mins=Duration.between(LocalTime.parse(val(start)),LocalTime.parse(val(stop))).toMinutes();if(mins<=0)throw new Exception();
      set(o,"startTime",val(start));set(o,"endTime",val(stop));set(o,"minutes",mins);set(o,"menu",val(food));apply.run();
     }catch(Exception e){toast("시작과 종료를 확인하세요.");}}).show();
    });
   }
  }catch(Exception ignore){}dlg.show();
 }
 void multiMove(List<Round> late){
  String[] names=new String[late.size()];boolean[] flags=new boolean[names.length];
  for(int i=0;i<names.length;i++){Round a=late.get(i);names[i]=ds(a.date())+"  "+a.title()+" · Day "+a.day();}
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle("이동할 밀린 복습").setMultiChoiceItems(names,flags,(d,i,on)->flags[i]=on).setNegativeButton("취소",null).setNeutralButton("전체 선택",null).setPositiveButton("날짜 선택",null).show();
  dlg.getButton(-3).setOnClickListener(v->{Arrays.fill(flags,true);for(int i=0;i<flags.length;i++)dlg.getListView().setItemChecked(i,true);});
  dlg.getButton(-1).setOnClickListener(v->{ArrayList<Round> chosen=new ArrayList<>();for(int i=0;i<flags.length;i++)if(flags[i])chosen.add(late.get(i));if(chosen.isEmpty()){toast("옮길 복습을 선택하세요.");return;}
   pickDate(today(),"새 복습일",date->{if(data.holiday(date)){toast("휴가일이에요.");return;}
    ask(ds(date)+"로 "+chosen.size()+"건 이동","선택한 회차만 옮겨요.","이동",()->{
     for(Round a:chosen){if(!a.r.has("scheduledDate"))set(a.r,"scheduledDate",a.date().toString());set(a.r,"targetDate",date.toString());}save();dlg.dismiss();focusBoard(chosen.get(0));});
   });
  });
 }
 void courseActions(Round a){
  menu(a.title(),new String[]{"수강 정보 수정","재복습 등록","수강 삭제"},i->{
   if(i==0){editRound(a);return;}if(end>0){toast("집중 종료 후 변경하세요.");return;}
   if(i==1){
    if(a.f!=null){toast("패턴 복습은 해당 회차의 완료 취소 후 다시 풀 수 있어요.");return;}
    ask("재복습을 등록할까요?",a.title()+"의 새 회차를 오늘부터 만들어요.","등록",()->{
     String title=a.l.optString("title");int count=a.l.optInt("orbitRepeat",0)+1;
     new Records(data).register(a.sub(),(count==1?"[재복습] ":"[재복습 "+count+"회차] ")+title.replaceFirst("^\\[재복습[^\\]]*\\] *",""),today());
     set(data.lectures.optJSONObject(data.lectures.length()-1),"orbitRepeat",count);set(a.l,"hasReReviewRegistered",true);set(a.l,"reReviewRegisteredAt",now());save();thisWeek();pickKey="";board();
    });return;
   }
   ask("전체 회차를 삭제할까요?",a.title()+"의 복습 일정과 채점이 목록에서 사라져요. 직전 기록은 설정에서 복구할 수 있어요.","수강 삭제",()->{
    try{write(file("study.previous"),data.pack());Data next=new Data(new JSONObject(data.pack()),map,guide,obj());
     for(JSONArray ar:new JSONArray[]{next.lectures,next.records})for(int j=ar.length()-1;j>=0;j--)if(a.l.optString("id").equals(ar.getJSONObject(j).optString("id")))ar.remove(j);
     write(file("study"),next.pack());data=next;review=null;pickKey="";board();
    }catch(Exception e){toast("삭제하지 못했어요.");}
   });
  });
 }
 void pc(){
  menu("PC 연결",new String[]{"계정 연결 · 웹 배포 후 사용","PC 소식 · 웹 배포 후 사용","학습 JSON 공유","지정 폴더에 새 사본 저장","PC 결과 파일 열기","최근 분석","최근 업데이트","저장 폴더 변경"},i->{
   if(i==3){transferDir();return;}if(i==4){openFile(8,"*/*");return;}if(i==5||i==6){lastNote(i==5?"analysis":"release");return;}if(i==7){chooseDir();return;}
   if(i==1){relay();return;}
   if(i==0){export(7);return;}
   try{
    String name=uid().replace("-","")+".json";File f=new File(getCacheDir(),name);write(f,data.pack());
    Uri uri=Uri.parse("content://"+getPackageName()+".image/"+name);
    Intent intent=new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);intent.setClipData(ClipData.newRawUri("학습 JSON",uri));startActivity(Intent.createChooser(intent,"개인 기록을 받을 기기 선택"));
   }catch(Exception e){toast("파일을 공유할 수 없어요.");}
  });
 }
 void relay(){try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://jgwdwon.github.io/human-os/?native-relay=1")));}catch(Exception e){toast("연결 페이지를 열 수 없어요.");}}
 int settingsPage;
 void settings(){
  base("setup");LinearLayout outer=scroll(body);gap(outer,12);
  LinearLayout head=row(outer);fill(head,text("설정",28,white,true),1);button(head,"Human OS   1.4.0    ·    업데이트 확인",0,updates::check).setTextColor(lav);
  gap(outer,18);LinearLayout pair=add(outer,line(compact?V:H),F,W);pair.setGravity(Gravity.TOP);
  LinearLayout tabs=compact?rail(pair):add(pair,line(V),282,W);
  String[] names={"백업과 복원","공부와 생활","화면과 알림","이전 앱 · PC"};
  for(int i=0;i<names.length;i++){
   int page=i;TextView t=button(tabs,names[i],settingsPage==i?soft:0,()->{settingsPage=page;settings();});
   t.setTextColor(settingsPage==i?lav:mut);if(!compact){t.setGravity(Gravity.CENTER_VERTICAL);t.setTextSize(18);t.setMinHeight(dp(58));}gap(tabs,6);
  }
  gap(pair,compact?14:32);
  LinearLayout l=compact?add(pair,line(V),F,W):fill(pair,line(V),1);l.getLayoutParams().height=W;
  if(settingsPage==0){
   LinearLayout backup=add(l,panel(),F,W);
   label(backup,"학습 기록과 필기를 한 파일에",23,white);gap(backup,10);
   label(backup,"공부시간, 강의, 복습, 채점, 일기와 교재 필기를 ZIP 하나에 저장해요.",16,mut).setLineSpacing(dp(3),1);gap(backup,18);
   LinearLayout controls=row(backup);
   button(controls,"전체 백업",lav,()->export(5));gap(controls,12);
   button(controls,"파일에서 복원",soft,()->{if(end>0){toast("집중 종료 후 복원하세요.");return;}openFile(4,"*/*");});
   gap(backup,16);String last=prefs.getString("lastFullBackup","");
   label(backup,last.isEmpty()?"교재 PDF는 별도로 보관하세요.":"마지막 전체 백업   "+last+"     ·     교재 PDF 제외",15,mut);
   gap(l,16);LinearLayout local=add(l,panel(),F,W);
   boolean on=prefs.getBoolean("autoEnabled",true);File[] copies=Continuation.history(getFilesDir());
   LinearLayout top=row(local);fill(top,text("기기 내 자동 백업",20,white,true),1);
   button(top,on?"사용 중":"꺼짐",on?lav:soft,()->{prefs.edit().putBoolean("autoEnabled",!on).apply();if(!on)Continuation.schedule(this);settings();});
   label(local,"집중 종료나 앱 전환 시 30분 간격으로 갱신해요. 최근 3일분을 보관하며 앱 삭제 시 함께 사라져요.",15,mut);
   if(prefs.getBoolean("autoFailed",false))label(local,"자동 백업 실패 · 저장 공간을 확인하고 전체 백업을 해주세요.",16,sun);
   if(copies.length>0){
    gap(local,10);String[] options=new String[copies.length];
    for(int i=0;i<options.length;i++)options[i]=new java.text.SimpleDateFormat("yyyy.MM.dd   HH:mm",Locale.KOREA).format(new Date(copies[i].lastModified()));
    button(row(local),"복원 지점 보기    ·    "+options[0]+"   ›",soft,()->{
     if(end>0){toast("집중 종료 후 복원하세요.");return;}
     menu("자동 백업에서 복원",options,i->readArchive(Uri.fromFile(copies[i])));
    });
   }else label(local,"아직 자동 백업이 없어요.",15,mut);
   gap(l,18);LinearLayout hints=add(l,panel(),F,W);
   label(hints,"복원할 때 필요한 것만 고르세요",19,white);gap(hints,10);
   label(hints,"전체  ·  학습 기록만  ·  필기만",17,lav);gap(hints,8);
   label(hints,"예전 JSON과 필기 ZIP도 같은 버튼에서 열 수 있어요. 앱 업데이트 후에는 따로 복원할 필요가 없어요.",16,mut).setLineSpacing(dp(4),1);
   gap(l,10);
   if(file("study.previous").exists()){setting(l,"직전 기록으로 돌아가기","복원 전 학습 기록으로 바꿔요. 필기는 그대로 유지돼요.",()->{if(end>0){toast("먼저 집중을 종료하세요.");return;}ask("이전 기록으로 돌아갈까요?","현재 기록과 직전 기록을 교환해요. 필기는 그대로 남아요.","교환",()->{try{Data back=new Data(local("study.previous"),map,guide,obj());write(file("study.previous"),data.pack());write(file("study"),back.pack());data=back;review=null;pickKey="";thisWeek();home();}catch(Exception e){toast("이전 기록을 불러오지 못했어요.");}});});}

  }else{
   LinearLayout group=add(l,panel(),F,W);label(group,names[settingsPage],22,white);gap(group,14);
   if(settingsPage==1){
    setting(group,"기록 관리","과목, 시험 D-day, 오늘의 퀘스트, 일기와 날짜별 기록",this::recordsMenu);
    setting(group,"휴가 관리","휴가 예약과 취소, 남은 일수 확인",this::holidays);
    setting(group,"회복지원 기준","기상 시각, 수면 시간, 식사와 연속 복습 감지",this::rules);
   }else if(settingsPage==2){
    setting(group,light()?"다크 모드로 전환":"라이트 모드로 전환","상단의 해와 달 아이콘으로도 바꿀 수 있어요.",this::changeTheme);
    setting(group,prefs.getBoolean("guideReminder",false)?"생각 정리 알림 끄기":"생각 정리 알림 켜기","오전과 오후에 한 번씩 알려드려요.",this::reminder);
    setting(group,"집중 종료 알림","Android 알림 허용과 소리 설정",()->{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},36);else startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE",getPackageName()));});
   }else{
    setting(group,"학습 기록 JSON 내보내기","PC 분석이나 이전 앱에 필요한 학습 기록만 저장해요.",()->export(3));
    setting(group,"이전 필기 가져오기","InkLab 22판 전용이에요. 같은 교재를 연결한 뒤 기존 필기가 없는 쪽에 추가해요.",()->openFile(6,"*/*"));
    setting(group,"PC와 파일 주고받기","학습 JSON을 공유하거나 PC에서 만든 결과 파일을 열어요. 자동 동기화는 지원하지 않아요.",this::pc);
   }
  }
 }
 void export(int code){
  boolean full=code==5;
  String name=(full?"HumanOS-":"human-os-backup-")+LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss",Locale.US))+(full?".zip":".json");
  try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(full?"application/zip":"application/json").putExtra(Intent.EXTRA_TITLE,name),code);}
  catch(Exception e){toast("저장 위치를 선택할 수 없어요.");}
 }
 void saveArchive(Uri uri){
  Work w=busy("전체 백업");update(w,"학습 기록과 필기 저장 중","완료될 때까지 기다려 주세요.",-1);
  String snapshot=data.pack();
  io.execute(()->{
   try{
    int count;
    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
     if(out==null)throw new IOException();
     count=Backup.save(getFilesDir(),snapshot,out,w);
    }
    finishWork(w,()->{
     prefs.edit().putString("lastFullBackup",LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy.MM.dd  HH:mm",Locale.US))).apply();
     if(screen.equals("setup"))settings();toast("전체 백업 완료  ·  학습 기록과 필기 "+count+"쪽");
    });
   }catch(Exception e){finishWork(w,()->toast("저장을 완료하지 못했어요. 이 파일은 복원에 사용하지 마세요."));}
  });
 }
 void readArchive(Uri uri){
  Work w=busy("백업 확인");Backup b=new Backup(this);
  io.execute(()->{
   try{
    w.stream=getContentResolver().openInputStream(uri);b.load(w.stream,w);
    runOnUiThread(()->{if(w!=work||dead||w.cancelled)b.clear();else finishWork(w,()->restoreOptions(b));});
   }catch(Exception e){b.clear();finishWork(w,()->toast("백업이 손상됐거나 지원하지 않는 형식이에요. 기존 기록은 유지했어요."));}
  });
 }
 void restoreOptions(Backup b){
  boolean hasData=b.records!=null,hasInk=!b.pages.isEmpty(),legacy=b.marks!=null;
  LinearLayout box=panel();label(box,"복원할 항목을 선택하세요",21,white);gap(box,10);
  label(box,(b.stamp.isEmpty()?"이전 백업":b.stamp)+(hasData?"    ·    강의 "+b.records.lectures.length()+"건":"")+(hasInk?"    ·    필기 "+b.pages.size()+"쪽":""),16,mut);gap(box,12);
  AlertDialog dlg=popup(box,540);dlg.setOnCancelListener(x->b.clear());
  java.util.function.IntConsumer choose=mode->{
   dlg.dismiss();boolean ink=(mode&Backup.PAGES)!=0,study=(mode&Backup.RECORDS)!=0;
   LinearLayout confirm=panel();label(confirm,"선택한 항목을 복원할까요?",21,white);gap(confirm,14);
   if(study)label(confirm,legacy?"현재 객관식 채점 전체를 교체해요.":"현재 학습 기록과 채점을 백업 내용으로 교체해요.",16,white);
   if(ink){gap(confirm,8);label(confirm,"같은 쪽의 필기를 덮어써요. 다른 쪽은 유지돼요. 같은 판본의 교재인지 확인하세요.",16,mut);}
   if(!study)label(confirm,"현재 학습 기록과 채점은 유지돼요.",16,lav);
   if(!ink)label(confirm,"기존 손글씨는 유지돼요.",16,lav);
   gap(confirm,18);LinearLayout buttons=row(confirm);AlertDialog ask=popup(confirm,510);ask.setOnCancelListener(x->b.clear());
   fill(buttons,btn("다시 선택",soft,()->{ask.dismiss();restoreOptions(b);}),1);gap(buttons,8);
   fill(buttons,btn("복원",lav,()->{
    ask.dismiss();if(end>0){b.clear();toast("집중 종료 후 복원하세요.");return;}
    try{b.apply(mode);review=chosen=null;pickKey="";thisWeek();home();toast("복원했어요.");}
    catch(Exception e){toast("복원에 실패했어요. 기존 기록을 확인하세요.");}
   }),1);
  };
  if(hasData&&hasInk)setting(box,"전체 복원","학습 기록과 채점, 필기를 함께 복원해요.",()->choose.accept(Backup.BOTH));
  if(hasData)setting(box,hasInk?"학습 기록만":"학습 기록 복원","채점을 포함해요. 손글씨는 유지해요.",()->choose.accept(Backup.RECORDS));
  if(hasInk)setting(box,"필기만","최근 공부시간과 채점은 유지해요.",()->choose.accept(Backup.PAGES));
  if(legacy)setting(box,hasInk?"필기와 객관식 채점":"객관식 채점 복원","현재 객관식 채점 전체를 교체해요.",()->choose.accept(hasInk?Backup.BOTH:Backup.RECORDS));
  gap(box,12);button(box,"취소",soft,dlg::cancel);
 }
 protected void onActivityResult(int req,int result,Intent intent){
  super.onActivityResult(req,result,intent);if(req==707){updates.back();return;}if(result!=RESULT_OK||intent==null||intent.getData()==null)return;Uri u=intent.getData();
  if(req==8){receiveNote(u);return;}
  if(req==9){try{
   getContentResolver().takePersistableUriPermission(u,intent.getFlags()&3);
   String old=prefs.getString("outbox","");prefs.edit().putString("outbox",u.toString()).apply();
   if(!old.isEmpty()&&!old.equals(u.toString()))try{getContentResolver().releasePersistableUriPermission(Uri.parse(old),3);}catch(Exception ignored){}
   ask("폴더 연결 완료","학습 기록과 일기가 포함된 JSON을 이 폴더에 저장할까요?","새 사본 저장",this::transferDir);
  }catch(Exception e){toast("폴더 권한을 확인하세요.");}return;}
  if(req==1){loadPdf(prefs.getString("pending","financeP"),u);return;}
  if(req==5){saveArchive(u);return;}
  if(req==3||req==7){
   String js=data.pack();io.execute(()->{try{
    try(OutputStream out=getContentResolver().openOutputStream(u,"wt")){out.write(js.getBytes(StandardCharsets.UTF_8));}
    runOnUiThread(()->{toast("학습 JSON을 저장했어요.");if(req==7&&!dead)relay();});
   }catch(Exception e){runOnUiThread(()->toast("저장하지 못했어요. 다른 위치를 선택하세요."));}});return;
  }
  if(end>0){toast("진행 중인 집중을 종료한 후 복원하세요.");return;}
  if(req==6){ink22(u);return;}
  if(req==2||req==4)readArchive(u);
 }
 void clearRestore(File dir){File[] files=dir.listFiles();if(files!=null)for(File f:files)f.delete();dir.delete();}
 protected void onResume(){super.onResume();resumed=visible=true;}
 protected void onPause(){
  resumed=visible=false;Continuation.remember(this);
  if(screen.equals("reader")&&paper!=null)paper.flush();
  if(!isChangingConfigurations())Continuation.schedule(this);
  super.onPause();
 }
 public void onConfigurationChanged(Configuration c){super.onConfigurationChanged(c);if(work!=null||data==null)return;
  if(screen.equals("reader")){if(paper!=null)paper.invalidate();return;}
  redrawPage();
 }
 void redrawPage(){switch(screen){case "week":board();break;case "books":shelf();break;case "setup":settings();break;case "report":report();break;case "rest":recovery();break;default:home();}
 }
 public void onBackPressed(){if(screen.equals("home"))moveTaskToBack(true);else if(screen.equals("reader")&&review!=null){pickKey=review.key();week=review.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));board();}else home();}
 protected void onDestroy(){dead=true;if(work!=null)work.cancelled=true;handler.removeCallbacksAndMessages(null);io.shutdownNow();super.onDestroy();}
 void question(){
  if(paper.image==null||page!=requested){toast("교재를 연 뒤 다시 눌러주세요.");return;}
  Bitmap original=paper.image;int pg=page;String k=key;
  float ratio=original.getWidth()/(float)Math.max(1,paper.getWidth()*paper.zoom);
  int x=Math.max(0,Math.round(-paper.left*ratio)),y0=Math.max(0,Math.round(-paper.top*ratio));
  int w=Math.min(original.getWidth()-x,Math.round(paper.getWidth()*ratio)),height=Math.min(original.getHeight()-y0,Math.round(paper.getHeight()*ratio));
  LinearLayout form=panel();EditText message=add(form,new EditText(this),F,W);message.setText("이 문제에서 어떤 조건을 보고 풀이 방법을 결정하는지, 해설의 생략된 계산까지 쉽게 설명해 줘.");
  EditText answer=add(form,new EditText(this),F,W);answer.setHint("같은 PDF의 해설 쪽 번호 (선택)");answer.setInputType(InputType.TYPE_CLASS_NUMBER);
  CheckBox clip=add(form,new CheckBox(this),F,W);clip.setText("현재 "+pg+"쪽은 화면에 보이는 부분만");clip.setChecked(true);
  label(form,"해설 쪽은 전체를 넣고 필기는 제외해요. 전송은 ChatGPT에서 직접 눌러주세요.",15,mut);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("GPT 질문").setView(form).setNegativeButton("취소",null).setPositiveButton("ChatGPT로 열기",null).create();dialog.show();
  dialog.getButton(-1).setOnClickListener(v->{
   String str=answer.getText().toString();int num;
   try{num=str.isEmpty()?0:Integer.parseInt(str);if(num<0||num>pages)throw new NumberFormatException();}catch(Exception e){answer.setError("쪽 번호를 확인하세요.");return;}
   boolean crop=clip.isChecked()&&w>0&&height>0;String msg=bookLabel(k)+" "+pg+"쪽  "+message.getText().toString().trim();dialog.dismiss();toast("질문 이미지 준비 중…");
   io.execute(()->{try{
    File[] old=getCacheDir().listFiles();if(old!=null)for(File f:old)if(f.getName().matches("[0-9a-f]{32}\\.png")&&System.currentTimeMillis()-f.lastModified()>3600000L)f.delete();
    Bitmap image=crop?Bitmap.createBitmap(original,x,y0,w,height):original; Bitmap sol=null;if(num>0&&num!=pg)try(PdfRenderer pdf=renderer(pdf(k));PdfRenderer.Page q=pdf.openPage(num-1)){sol=render(q,1320);}
    TextPaint p=new TextPaint(3);p.setTextSize(32);p.setColor(0xff111820);
    StaticLayout desc=StaticLayout.Builder.obtain(msg,0,msg.length(),p,1260).build();
    int y=desc.getHeight()+48,h=image.getHeight()*1320/image.getWidth();
    Bitmap out=Bitmap.createBitmap(1320,y+h+(sol==null?0:sol.getHeight()),Bitmap.Config.ARGB_8888);
    Canvas c=new Canvas(out);c.drawColor(Color.WHITE);c.save();c.translate(30,24);desc.draw(c);c.restore();c.drawBitmap(image,null,new Rect(0,y,1320,y+h),p);if(sol!=null)c.drawBitmap(sol,0,y+h,p);
    String name=uid().replace("-","")+".png";try(OutputStream stream=new FileOutputStream(new File(getCacheDir(),name))){if(!out.compress(Bitmap.CompressFormat.PNG,100,stream))throw new IOException();}
    Uri uri=Uri.parse("content://"+getPackageName()+".image/"+name);
    runOnUiThread(()->{if(dead||!resumed)return;Intent i=new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_TEXT,msg).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);i.setClipData(ClipData.newRawUri("교재 질문",uri));
    try{startActivity(new Intent(i).setPackage("com.openai.chatgpt"));}catch(Exception missing){ask("ChatGPT를 열지 못했어요","다른 앱을 선택할까요?","공유 목록",()->startActivity(Intent.createChooser(i,"질문 공유")));}});
   }catch(Exception|OutOfMemoryError e){runOnUiThread(()->toast("질문 준비 실패 · 쪽 번호와 저장 공간을 확인하세요."));}});
  });
 }
}

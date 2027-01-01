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
 // A horizontal group sized to content must measure its children's natural
 // heights. MATCH_PARENT here can make a spacer the only source of row height.
 <T extends View>T fill(LinearLayout l,T v,float n){
  ViewGroup.LayoutParams row=l.getLayoutParams();
  boolean natural=row==null||row.height==W;
  l.addView(v,l.getOrientation()==H?lp(0,natural?W:F,n):lp(F,0,n));return v;
 }
 void gap(LinearLayout l,int n){add(l,new Space(this),n,n);}
 void pad(View v,int h,int dy){v.setPadding(dp(h),dp(dy),dp(h),dp(dy));}
 LinearLayout line(int d){LinearLayout l=new LinearLayout(this);l.setOrientation(d);if(d==H)l.setBaselineAligned(false);l.setGravity(d==H?Gravity.CENTER_VERTICAL:Gravity.START);return l;}
 GradientDrawable shape(int color,int radius){GradientDrawable g=new GradientDrawable();g.setColor(color);g.setCornerRadius(dp(radius));return g;}
 LinearLayout panel(){LinearLayout l=line(V);pad(l,compact?13:24,compact?13:20);l.setBackground(shape(card,16));return l;}
 Typeface faceFont;
 TextView text(String name,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(name);t.setTextSize(size);t.setTextColor(color);t.setGravity(Gravity.CENTER_VERTICAL);t.setIncludeFontPadding(false);if(faceFont==null)faceFont=Typeface.createFromAsset(getAssets(),"study.otf");t.setTypeface(faceFont,bold?Typeface.BOLD:Typeface.NORMAL);return t;}
 TextView label(LinearLayout l,String s,int z,int c){return add(l,text(s,z,c,z>=18),F,W);}
 TextView btn(String s,int color,Runnable action){TextView t=text(s,compact?14:16,color==lav||color==sun||color==mint?bg:white,true);t.setGravity(Gravity.CENTER);t.setMinWidth(dp(46));t.setMinHeight(dp(48));t.setMaxLines(2);t.setEllipsize(TextUtils.TruncateAt.END);pad(t,compact?8:14,7);t.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x448e9ce9),shape(color,11),null));t.setOnClickListener(v->{
   if(color==lav||s.equals("풀이 지우기")||s.equals("풀이 복구")||"○△×—".contains(s))v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
   action.run();
  });return t;}
 TextView button(LinearLayout l,String s,int c,Runnable r){
  TextView v=add(l,btn(s,c,r),l.getOrientation()==V?F:W,W);
  if("‹".equals(s)||"›".equals(s)){v.setTextSize(26);v.setTypeface(faceFont);pad(v,10,1);v.setMinWidth(dp(48));}
  return v;
 }
 void grow(LinearLayout l){fill(l,new Space(this),1);}
 LinearLayout row(LinearLayout l){return add(l,line(H),F,W);}
 LinearLayout rail(LinearLayout l){HorizontalScrollView sv=add(l,new HorizontalScrollView(this),F,W);sv.setHorizontalScrollBarEnabled(false);LinearLayout r=line(H);sv.addView(r);return r;}
 LinearLayout scroll(LinearLayout l){ScrollView sv=fill(l,new ScrollView(this),1);LinearLayout col=line(V);sv.addView(col);sv.setFillViewport(true);return col;}
 void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 AlertDialog popup(LinearLayout box,int width){return popup(box,width,dlg->{});}
 AlertDialog popup(LinearLayout box,int width,java.util.function.Consumer<AlertDialog> prepare){
  ScrollView sc=new ScrollView(this);sc.addView(box);sc.setVerticalScrollBarEnabled(true);
  AlertDialog dlg=new AlertDialog.Builder(this).setView(sc).create();
  prepare.accept(dlg);dlg.show();Window win=dlg.getWindow();win.setBackgroundDrawable(shape(card,20));win.setDimAmount(.62f);
  win.setLayout(Math.min(dp(width),getResources().getDisplayMetrics().widthPixels-dp(30)),W);return dlg;
 }
 void confirmButtons(LinearLayout box,String cancel,String ok,Runnable back,Runnable accept){
  boolean narrow=getResources().getConfiguration().screenWidthDp<415&&ok.length()>8;
  LinearLayout line=add(box,line(narrow?V:H),F,W);
  TextView no=btn(cancel,soft,back),yes=btn(ok,lav,accept);
  for(TextView b:new TextView[]{no,yes}){
   b.setMinHeight(dp(52));b.setMaxLines(Integer.MAX_VALUE);b.setEllipsize(null);
  }
  if(narrow){add(line,yes,F,W);gap(line,8);add(line,no,F,W);}
  else{fill(line,no,1);gap(line,10);fill(line,yes,1.55f);}
 }
 void ask(String title,String msg,String ok,Runnable r){
  LinearLayout box=panel();label(box,title,22,white);gap(box,14);
  label(box,msg,17,mut).setLineSpacing(dp(4),1);gap(box,24);
  popup(box,492,d->confirmButtons(box,"취소",ok,d::dismiss,()->{d.dismiss();r.run();}));
 }
 void menu(String title,String[] options,java.util.function.IntConsumer fn){
  LinearLayout box=panel(),head=row(box);fill(head,text(title,22,white,true),1);
  if(options.length>12){
   // Keep the close button available even with years of outstanding reviews.
   ListView rows=add(box,new ListView(this),F,Math.max(120,Math.min(520,getResources().getConfiguration().screenHeightDp-180)));
   rows.setAdapter(new BaseAdapter(){
    public int getCount(){return options.length;}
    public Object getItem(int i){return options[i];}
    public long getItemId(int i){return i;}
    public View getView(int i,View convert,ViewGroup parent){
     TextView item=convert==null?text("",17,white,false):(TextView)convert;
     item.setText(options[i]);item.setMinHeight(dp(56));pad(item,10,10);return item;
    }
   });
   AlertDialog many=popup(box,550);
   button(head,"닫기",0,many::dismiss).setTextColor(lav);
   rows.setOnItemClickListener((v,item,index,id)->{many.dismiss();fn.accept(index);});
   return;
  }
  AlertDialog dlg=popup(box,510);
  button(head,"닫기",0,dlg::dismiss).setTextColor(lav);gap(box,12);
  for(int i=0;i<options.length;i++){int pos=i;setting(box,options[i],"",()->{dlg.dismiss();fn.accept(pos);});}
 }
 void setting(LinearLayout group,String name,String detail,Runnable action){
  LinearLayout l=add(group,line(H),F,W);l.setMinimumHeight(dp(53));pad(l,4,12);
  LinearLayout words=line(V);l.addView(words,lp(0,W,1));
  TextView title=label(words,name,17,white);title.setTypeface(faceFont,Typeface.BOLD);
  if(!detail.isEmpty()){gap(words,5);label(words,detail,15,mut).setLineSpacing(dp(2),1);}
  l.setContentDescription(detail.isEmpty()?name:name+" · "+detail);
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
 JSONObject local(String name)throws Exception{AtomicFile af=new AtomicFile(file(name));return (af.getBaseFile().exists()||file(name+".bak").exists())?new JSONObject(read(af.openRead())):obj();}
 static void write(File file,String json)throws Exception{AtomicFile a=new AtomicFile(file);FileOutputStream o=a.startWrite();try{o.write(json.getBytes(StandardCharsets.UTF_8));a.finishWrite(o);}catch(Exception e){a.failWrite(o);throw e;}}
 boolean save(){try{JSONObject ctx=data.root.optJSONObject("analysisContext");if(ctx!=null){JSONObject prev=ctx.optJSONObject("appUsage");if(prev!=null&&!prev.optString("revision").equals(guide.optString("revision"))&&!ctx.has("orbitPriorGuide"))set(ctx,"orbitPriorGuide",prev);set(ctx,"appUsage",guide);}write(file("study"),data.pack());return true;}catch(Exception e){toast("저장 실패 · 저장 공간을 확인하고 백업하세요.");return false;}}
 public void onCreate(Bundle state){
  super.onCreate(state);File[] oldCache=getCacheDir().listFiles();if(oldCache!=null)for(File f:oldCache)if(f.getName().matches("[a-f0-9]{32}[.](png|json)")&&System.currentTimeMillis()-f.lastModified()>3600000L)f.delete();frame=new FrameLayout(this);frame.setBackgroundColor(bg);
  if(Build.VERSION.SDK_INT>=35)frame.setOnApplyWindowInsetsListener((v,i)->{Insets a=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());v.setPadding(a.left,a.top,a.right,a.bottom);return i;});
  setContentView(frame);
  File[] cached=getCacheDir().listFiles();if(cached!=null)for(File f:cached)if(f.getName().matches("[a-f0-9]{32}[.]apk")&&System.currentTimeMillis()-f.lastModified()>3600000L)f.delete();
  prefs=getSharedPreferences("orbit",0);
  try{Backup.recover(this);map=new JSONObject(read(getAssets().open("map.json")));guide=new JSONObject(read(getAssets().open("guide.json")));data=new Data(local("study"),map,guide,obj());}
  catch(Exception e){frame.addView(text("저장 자료를 읽을 수 없어요. 원본을 보호하기 위해 기록을 중단했어요.",18,white,true));return;}
  start=prefs.getLong("start",0);end=prefs.getLong("end",0);timerType=prefs.getString("type","");timerId=prefs.getString("id","");timerSub=prefs.getString("sub","");timerKey=prefs.getString("round","");
  if(end>0){sub=timerSub;kind=timerType;}else sub=data.root.optString("selectedSubject",FIN);if(sub.equals("null")||sub.trim().isEmpty())sub=FIN;
  duration=prefs.getInt("duration",30);month=today().withDayOfMonth(1);thisWeek();if(end>0&&prefs.contains("unwrittenEnd"))stop(false);else if(end>System.currentTimeMillis())FocusAlarm.schedule(this,end);if(!Continuation.resume(this))home();handler.post(tick);prefs.edit().remove("mealStart").remove("guideReminder").apply();ThoughtAlarm.update(this);
 }
 void thisWeek(){selected=today();week=today().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));}
 boolean light(){return "light".equals(data.root.optString("theme"));}
 void palette(boolean day){
  bg=day?0xffeff2f4:0xff101316;card=day?0xffffffff:0xff191e22;soft=day?0xffdce6eb:0xff283137;white=day?0xff162831:0xfff6f6ff;mut=day?0xff425569:0xffbbc4ce;lav=day?0xff145d56:0xff9bdfe5;blue=day?0xff2a5991:0xff93cafc;sun=day?0xff9e5018:0xffffc08d;mint=day?0xff206750:0xff8ae1c2;
 }
 int restoringPage;
 boolean flushPages(){
  if(!screen.equals("reader"))return true;
  boolean saved=(paper==null||paper.flush())&&(practice==null||practice.pad.flush());
  if(!saved)toast("필기를 저장하지 못했어요. 저장 공간을 확인하고 다시 시도하세요.");
  return saved;
 }
 void base(String where){
  stopWaves();agenda=null;beacon=null;
  if(!where.equals("home"))leavePanel=null;
  if(!where.equals("reader")){if(screen.equals("reader"))Continuation.remember(this);practice=null;}
  if(!where.equals("reader")){restoringPage=0;prefs.edit().remove("openBook").apply();}
  boolean animate=!screen.equals(where)&&!where.equals("reader")&&frame.getChildCount()>0;
  palette(light()&&!where.equals("reader"));frame.setBackgroundColor(bg);
  epoch++;screen=where;clock=null;compact=getResources().getConfiguration().screenWidthDp<980;
  frame.removeAllViews();body=line(V);frame.addView(body);
  if(animate&&android.animation.ValueAnimator.areAnimatorsEnabled()){
   body.setAlpha(.92f);body.setTranslationY(dp(5));body.animate().alpha(1f).translationY(0).setDuration(145).start();
  }
  if(where.equals("reader"))return;fullscreen=false;frame.setSystemUiVisibility(0);
  boolean edge=!compact&&(where.equals("home")||where.equals("week"));
  pad(body,compact?10:edge?0:25,compact?6:0);LinearLayout nav=compact?rail(body):row(body);
  if(!compact){nav.setMinimumHeight(dp(76));pad(nav,edge?30:5,9);}
  if(!compact){
   ImageView brand=add(nav,new ImageView(this),48,48);brand.setImageResource(getResources().getIdentifier("emblem","drawable",Study.class.getPackage().getName()));brand.setClipToOutline(true);brand.setBackground(shape(0xff061123,24));brand.setOutlineProvider(ViewOutlineProvider.BACKGROUND);brand.setContentDescription("Human OS");brand.setOnClickListener(v->home());
   add(nav,text(" Human OS",21,white,true),130,54);grow(nav);
  }
  String[] ids={"home","week","books","report","rest"};
  Runnable[] actions={this::home,this::board,this::shelf,this::report,this::recovery};
  String[] names={"공부방","복습","교재","리포트","회복지원"};
  for(int i=0;i<5;i++){
   boolean on=ids[i].equals(where);TextView t=button(nav,names[i],0,actions[i]);t.setTextColor(on?white:mut);t.setTextSize(compact?15:18);if(!compact)pad(t,18,9);
   if(on){t.setSelected(true);android.graphics.drawable.LayerDrawable bar=new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{shape(lav,1)});bar.setLayerHeight(0,dp(3));bar.setLayerGravity(0,Gravity.BOTTOM|Gravity.FILL_HORIZONTAL);t.setBackground(bar);}
   gap(nav,compact?1:6);
  }
  if(!compact)grow(nav);
  if(end>0&&!where.equals("home")){clock=button(nav,"",0,this::timerActions);clock.setTextColor(timerType.equals("lecture")?blue:lav);clock.setTextSize(compact?14:18);}
  else if(!compact&&getResources().getConfiguration().screenWidthDp>1280)button(nav,today().format(DateTimeFormatter.ofPattern("M월 d일 EEEE",Locale.KOREAN)),0,this::home);
  icon(nav,"refresh","앱 업데이트 확인",false,updates::check);
  icon(nav,light()?"moon":"sun",light()?"다크 모드로 전환":"라이트 모드로 전환",false,this::changeTheme);
  icon(nav,"gear","설정",where.equals("setup"),this::settings);
  if(!compact)add(body,new View(this),F,1).setBackgroundColor(soft);
  if(!edge)gap(body,compact?6:18);sync();
 }
 String hm(int m){return m/60+"시간 "+m%60+"분";}
 String ds(LocalDate d){return d.format(DateTimeFormatter.ofPattern("M월 d일",Locale.KOREAN));}
 String mode(String type){return type.equals("review")?"복습·자습":"강의 수강";}
 boolean autoStart;int pendingRead=-1;TextView patternLabel;
 Round roundByKey(String key){
  if(key.isEmpty())return null;
  for(Round r:data.range(null,LocalDate.of(9999,12,31)))if(key.equals(r.key()))return r;
  return null;
 }
 Q readingTask(Round a,List<Q> tasks){
  if(end<=0||a==null||a.done()||!a.key().equals(timerKey)||!a.key().equals(prefs.getString("openRound",""))||!timerId.equals(prefs.getString("readerSession","")))return null;
  String last=prefs.getString("openQ","");
  for(Q q:tasks)if(Continuation.point(q,a).equals(last))return q;
  return null;
 }
 void home(){if(!flushPages())return;
  if(end>0){sub=timerSub;kind=timerType;}
  Round activeRound=roundByKey(timerKey);
  if(screen.equals("reader"))Continuation.remember(this);
  List<Q> activeTasks=activeRound!=null&&activeRound.f!=null?data.queue(activeRound):Collections.emptyList();
  Q current=readingTask(activeRound,activeTasks);
  if(current==null)for(Q q:activeTasks)if(pending(activeRound,q)){current=q;break;}
  autoStart=false;pendingRead=-1;
  homeDate=today();base("home");LinearLayout wrap=scroll(body),l=add(wrap,line(compact?V:H),F,W);
  int height=Math.max(695,getResources().getConfiguration().screenHeightDp-77);
  boolean away=data.holiday(homeDate);
  if(!away||end>0||!homeDate.equals(leavePanel))leavePanel=null;
  boolean resting=away&&end==0&&leavePanel==null;
  LinearLayout left=panel(),right=line(V);int minutes=data.total(homeDate);
  left.setBackground(beacon=new Scene(this,away?"homeLeave":"home"+(minutes>=420?3:minutes>=240?2:minutes>=120?1:0)));
  if(compact){add(l,left,F,655);gap(l,14);add(l,right,F,W);}else{l.addView(left,lp(0,height,1));pad(left,32,26);l.addView(right,lp(0,W,.755f));
   right.setBackgroundColor(light()?0xffe8eff1:0xff181b20);pad(right,getResources().getConfiguration().screenWidthDp<1170?17:31,15);
   right.setMinimumHeight(dp(height));}
  palette(false);
  if(resting)Holiday.front(this,left,compact?655:height);
  else {
  LinearLayout tabs=row(left);if(!compact)pad(tabs,10,8);
  LinearLayout segment=add(tabs,line(H),W,W);GradientDrawable track=shape(0xdf13171c,32);track.setStroke(dp(1),0xff30373c);segment.setBackground(track);pad(segment,5,5);
  for(String ty:new String[]{"lecture","review"}){
   boolean on=kind.equals(ty);TextView choice=button(segment,mode(ty),on?lav:0,()->{
    if(end>0){if(!kind.equals(ty))toast("집중을 종료한 뒤 종류를 바꿀 수 있어요.");return;}
    kind=ty;home();
   });choice.setBackground(shape(on?lav:0,26));choice.setSelected(on);choice.setMinHeight(dp(44));pad(choice,compact?10:23,6);
  }
  grow(tabs);
  button(tabs,duration+"분 집중    ▾",0,()->menu(end>0?"다음 집중 시간":"집중 시간",new String[]{"15분","25분","30분","45분","50분","60분"},i->{duration=new int[]{15,25,30,45,50,60}[i];prefs.edit().putInt("duration",duration).apply();home();})).setTextSize(17);
  gap(left,compact?12:16);
  if(!away)agenda=new Agenda(this,left);
  else if(end==0)Holiday.back(this,left);
  FrameLayout ring=fill(left,new FrameLayout(this),1);
  LinearLayout face=line(V);face.setGravity(Gravity.LEFT|Gravity.CENTER_VERTICAL);pad(face,16,0);ring.addView(face);
  String subjectName=sub.equals(FIN)?"재무회계":sub.equals(COST)?"원가관리회계":sub;
  TextView subject=button(face,end>0?"●   "+subjectName+"    ·    "+(timerType.equals("lecture")?"강의 수강":timerKey.isEmpty()?"자습":"복습")+" 중":subjectName+"   ▾",0,()->{if(end>0){timerActions();return;}Set<String> subjects=new LinkedHashSet<>();try{JSONArray saved=new JSONArray(data.root.getString("subjects"));for(int x=0;x<saved.length();x++)subjects.add(saved.getString(x));}catch(Exception ignored){}subjects.add(FIN);subjects.add(COST);subjects.add("기타");String[] all=subjects.toArray(new String[0]);menu("공부 과목",all,i->{sub=all[i];set(data.root,"selectedSubject",sub);save();home();});});subject.getLayoutParams().width=W;subject.setTextColor(end>0?lav:white);subject.setTextSize(19);pad(subject,0,0);
  clock=add(face,text("",compact?71:height<750?112:136,white,false),W,W);clock.setGravity(Gravity.LEFT);clock.setTypeface(faceFont);clock.setLetterSpacing(-.05f);clock.setFontFeatureSettings("tnum");
  if(activeRound!=null){
   gap(face,compact?9:17);
   TextView topic=label(face,current==null?activeRound.title():patternTitle(activeRound,current),compact?18:24,white);
   topic.setMaxLines(2);topic.setEllipsize(TextUtils.TruncateAt.END);topic.setMaxWidth(dp(compact?340:470));topic.getLayoutParams().width=W;
   gap(face,10);label(face,(current==null?"":activeRound.l.optString("title")+"강      /      ")+"Day "+activeRound.day()+(current==null?"":"      /      "+current.text()),16,white);
  }
  gap(left,8);
  LinearLayout actions=row(left);if(!compact)actions.setPadding(dp(12),0,dp(getResources().getConfiguration().screenWidthDp*(end>0?.195f:.238f)),0);else actions.setPadding(0,0,dp(Math.max(0,getResources().getConfiguration().screenWidthDp*(end>0?.12f:.39f))),0);
  if(away&&!compact&&end==0)actions.setPadding(dp(12),0,dp((int)(getResources().getConfiguration().screenWidthDp*.284f)),0);
  boolean standalone=end>0&&timerKey.isEmpty()&&!bookSubject();
  String again=activeRound!=null&&activeRound.f==null?"복습 현황 보기":bookSubject()?"교재로 돌아가기    →":"복습 이어가기";
  TextView go=fill(actions,btn(end>0?standalone?"집중 종료":again:kind.equals("lecture")?"강의 시작":"복습 시작",lav,()->{
   if(standalone){timerActions();return;}if(end>0){resume();return;}if(kind.equals("review")){todayPick();return;}startFocus("");if(bookSubject()&&has(bookKey(sub,false)))openLast();else{home();if(bookSubject())missing(bookKey(sub,false));}
  }),1);
  go.setTextSize(19);go.setMinHeight(dp(58));go.setBackground(shape(lav,12));
  if(end>0&&!standalone){gap(actions,10);outline(actions,"집중 종료",this::timerActions).setMinHeight(dp(58));}
  gap(left,30);
  LinearLayout stats=add(left,line(H),F,78);stats.setBackgroundColor(0x77101316);pad(stats,14,4);
  for(String ty:new String[]{"total","lecture","review"}){
   LinearLayout group=fill(stats,line(V),1);group.setGravity(Gravity.CENTER_VERTICAL);
   boolean total=ty.equals("total");label(group,total?"오늘 순공":mode(ty),compact?15:16,mut);gap(group,5);
   int m=total?minutes:data.minutes(today(),ty);
   label(group,compact?shortTime(m):hm(m),compact?17:23,total?lav:white).setTypeface(faceFont);
  }
  }
  palette(light());calendar(right);
  int afterCalendar=right.getChildCount();
  LinearLayout plan=right;LinearLayout h=row(plan);
  TextView heading=fill(h,text("오늘의 복습",compact?18:21,white,true),1);
  TextView seeAll=button(h,"전체 보기",0,()->{thisWeek();pickKey="";board();});seeAll.setTextColor(lav);pad(seeAll,4,6);
  List<Round> due=data.range(today(),today());due.sort(Comparator.comparingInt(a->a.key().equals(timerKey)?0:a.done()?2:1));
  int completed=0;for(Round a:due)if(a.done()&&!a.r.optBoolean("isSkipped"))completed++;
  SpannableString countLabel=new SpannableString("오늘의 복습    "+completed+" / "+due.size());
  countLabel.setSpan(new android.text.style.ForegroundColorSpan(lav),6,countLabel.length(),Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);heading.setText(countLabel);
  if(!due.isEmpty()){LinearLayout meter=add(plan,line(H),F,5);for(int i=0;i<due.size();i++){if(i>0)gap(meter,3);fill(meter,new View(this),1).setBackground(shape(i<completed?lav:soft,3));}}

  LinearLayout roster=plan;
  if(!compact&&due.size()>2){
   int rows=monthRows(month);
   int available=height-125-rows*(tileHeight(rows)+4)-191-(height-125-rows*(tileHeight(rows)+4)>=339?29:0);
   int step=Math.max(62,(int)Math.ceil(44*getResources().getConfiguration().fontScale)+17);
   available=Math.max(2,available/step)*step;
   ScrollView sc=add(plan,new ScrollView(this),F,available);
   roster=line(V);sc.addView(roster);
   sc.setOnTouchListener((v,e)->{
    if(e.getActionMasked()==MotionEvent.ACTION_DOWN&&(v.canScrollVertically(1)||v.canScrollVertically(-1)))v.getParent().requestDisallowInterceptTouchEvent(true);
    return false;
   });
  }
  for(Round a:due){
   boolean running=a.key().equals(timerKey),skipped=a.r.optBoolean("isSkipped");
   List<Q> tasks=running?activeTasks:data.queue(a);
   int marked=0;Q first=null;
   for(Q q:tasks){if(!pending(a,q))marked++;else if(first==null)first=q;}
   String status=skipped?"건너뜀":a.done()?"완료":running?"집중 중":marked>0?"이어서 풀기":tasks.isEmpty()&&a.f!=null?"기록 확인":"시작";
   String target=first==null?"":(first.n>100?"별도":"패턴 "+Data.pad(first.n))+"   "+first.text();
   if(!tasks.isEmpty()&&(running||marked>0))target=marked+" / "+tasks.size()+" 문항";
   if(a.done())target="";
   LinearLayout item=row(roster);item.setMinimumHeight(dp(60));pad(item,4,6);
   LinearLayout info=fill(item,line(V),1);
   String name=a.title()+(a.f!=null?"강":"")+"     ·     Day "+a.day();
   TextView headline=label(info,name,17,running?lav:white);headline.setTypeface(faceFont,Typeface.BOLD);
   headline.setMaxLines(2);headline.setEllipsize(TextUtils.TruncateAt.END);
   gap(info,3);label(info,a.f==null?"일반 복습":a.day()==1?"패턴 예제":a.day()==4?"예제와 짝수 객관식":a.day()==7?"예제와 홀수 객관식":a.day()==14?"오답 다시 풀기":"누적 복습",15,mut);
   if(!target.isEmpty()&&getResources().getConfiguration().screenWidthDp>1100){add(item,text(target,15,mut,false),W,W);gap(item,14);}
   TextView tag=add(item,text(status,15,a.done()?mut:lav,true),W,W);
   tag.setGravity(Gravity.CENTER);tag.setMinWidth(dp(66));pad(tag,5,8);
   if(!a.done()&&running)tag.setBackground(shape(soft,8));
   item.setContentDescription(name+" · "+target+" · "+status);
   boolean showRecord=tasks.isEmpty()&&a.f!=null&&!a.done();
   item.setOnClickListener(v->{if(showRecord)focusBoard(a);else openRound(a);});
   add(roster,new View(this),F,1).setBackgroundColor(soft);
  }
  if(due.isEmpty()){
   gap(plan,12);
   if(data.holiday(today())){
    heading.setText("복습 일정");
    nextReview(plan,today(),false);
   }else label(plan,"오늘 남은 복습이 없어요.",16,mut);
  }
  if(!compact&&due.size()>2&&height-125-monthRows(month)*(tileHeight(monthRows(month))+4)>=339){
   int inProgress=0,waiting=0,skipped=0;
   for(Round a:due){
    if(a.r.optBoolean("isSkipped")){skipped++;continue;}
    if(a.done())continue;
    boolean begun=a.key().equals(timerKey);
    if(!begun&&a.f!=null)for(Q item:data.queue(a))if(!pending(a,item)){begun=true;break;}
    if(begun)inProgress++;else waiting++;
   }
   TextView summary=label(plan,"진행 중 "+inProgress+"건    ·    대기 "+waiting+"건    ·    완료 "+completed+"건"+(skipped==0?"":"    ·    건너뜀 "+skipped+"건"),14,mut);
   summary.setMinimumHeight(dp(29));
  }
  if(!compact)grow(plan);gap(plan,12);
  boolean tight=getResources().getConfiguration().screenWidthDp<1190||getResources().getConfiguration().fontScale>1.15f;
  boolean stack=compact&&getResources().getConfiguration().screenWidthDp<540;
  LinearLayout quick=add(plan,line(stack?V:H),F,W);
  quick.setMinimumHeight(dp(64));pad(quick,8,5);
  GradientDrawable surface=shape(light()?0xfff9fbfc:0xff222930,14);
  surface.setStroke(dp(1),light()?0xffcbd9de:0xff35424a);quick.setBackground(surface);
  EditText journal=stack?add(quick,new EditText(this),F,W):fill(quick,new EditText(this),1);
  journal.setSingleLine(false);journal.setHorizontallyScrolling(false);journal.setRawInputType(android.text.InputType.TYPE_CLASS_TEXT);
  journal.setHorizontalScrollBarEnabled(false);journal.setVerticalScrollBarEnabled(false);
  journal.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);journal.setIncludeFontPadding(true);
  journal.setTextSize(18);journal.setTextColor(white);journal.setHintTextColor(mut);journal.setHint("오늘의 한 줄");journal.setTypeface(faceFont);
  journal.setBackground(null);pad(journal,tight?7:12,6);journal.setMinHeight(dp(52));
  if(!tight||stack)journalIcon(journal,0,lav);
  LocalDate day=homeDate;String draft="draft-"+day;journal.setText(prefs.getString(draft,""));journal.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE);
  journal.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence c,int a,int b,int d){} public void onTextChanged(CharSequence c,int a,int b,int d){}public void afterTextChanged(Editable e){prefs.edit().putString(draft,e.toString()).apply();}});
  Runnable commit=()->{if(val(journal).isEmpty()){editLife(day);return;}if(addLine(day,val(journal))){journal.setText("");journal.clearFocus();getSystemService(android.view.inputmethod.InputMethodManager.class).hideSoftInputFromWindow(journal.getWindowToken(),0);}};
  journal.setOnEditorActionListener((v,i,e)->{if(i==6){commit.run();return true;}return false;});
  LinearLayout tools=stack?row(quick):quick;
  TextView journalAction=button(tools,"일기 보기",0,commit);
  journalAction.setMinWidth(dp(tight?77:110));pad(journalAction,tight?7:10,6);
  Runnable style=()->{
   boolean write=!val(journal).isEmpty();
   journalAction.setText(write?"저장":"일기 보기");journalAction.setTextSize(16);
   journalAction.setTextColor(write?lav:white);
   if(!tight||stack)journalIcon(journalAction,write?16:14,lav);
   journalAction.setBackground(shape(write?(light()?0xffd7eced:0xff2d444a):0,9));
  };style.run();
  journal.addTextChangedListener(new TextWatcher(){public void beforeTextChanged(CharSequence c,int a,int b,int d){}public void onTextChanged(CharSequence c,int a,int b,int d){}public void afterTextChanged(Editable e){style.run();}});
  if(stack)grow(tools);
  gap(tools,5);add(tools,new View(this),1,24).setBackgroundColor(light()?0xffc7d4d9:0xff435059);gap(tools,5);
  TextView sleep=button(tools,"수면 기록",0,()->lifeForm(1));sleep.setTextColor(white);sleep.setTextSize(16);
  pad(sleep,tight?7:11,6);if(!tight||stack)journalIcon(sleep,15,light()?blue:0xffc3bcf8);
  // Do not bury quick notes below every review in a narrow window.
  if(compact||getResources().getConfiguration().screenHeightDp<780){
   plan.removeView(quick);int pos=compact?0:afterCalendar;
   plan.addView(quick,pos);
   LinearLayout.LayoutParams quickParams=(LinearLayout.LayoutParams)quick.getLayoutParams();
   quickParams.bottomMargin=dp(compact?14:6);
  }
  sync();
 }
 void nextReview(LinearLayout box,LocalDate date,boolean onPhoto){
  LocalDate next=null;int count=0;
  for(Round r:data.range(date.plusDays(1),LocalDate.MAX)){
   if(r.done())continue;
   if(next==null)next=r.date();
   if(!next.equals(r.date()))break;
   count++;
  }
  if(next==null){label(box,"다음 복습 일정이 없어요.",16,onPhoto?Color.WHITE:mut);return;}
  LocalDate target=next;
  String when=ds(target)+"("+("일월화수목금토".charAt(target.getDayOfWeek().getValue()%7))+")";
  TextView link=button(box,"다음 복습    "+when+"    "+count+"건 보기",onPhoto?0xffa1e0e4:soft,()->{
   selected=target;week=target.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey="";board();
  });
  link.setTextColor(onPhoto?0xff102328:lav);link.setTextSize(17);link.getLayoutParams().width=W;
 }
 // Preserve the original move summary, but link each round to its actual current date.
 void leaveDetails(LinearLayout pane,LinearLayout all,LocalDate date){
  for(JSONObject v:list(data.vacations)){
   String start=v.optString("startDate",v.optString("date","")),end=v.optString("endDate",start);
   if(start.compareTo(date.toString())>0||end.compareTo(date.toString())<0)continue;
   Map<String,Integer> counts=new TreeMap<>();Set<String> keys=new HashSet<>();
   for(JSONObject move:list(v.optJSONArray("reviewMoves"))){
    String before=move.optString("from"),after=move.optString("to");
    if(before.equals(date.toString()))keys.add(move.optString("lectureId")+":"+move.optString("reviewId"));
    try{
     LocalDate from=LocalDate.parse(before),to=LocalDate.parse(after);
     counts.merge(from+"|"+to,1,Integer::sum);
    }catch(DateTimeException ignored){}
   }
   if(!keys.isEmpty()){
    java.util.List<Round> moved=data.range(null,LocalDate.MAX);moved.removeIf(r->!keys.contains(r.key()));
    if(!moved.isEmpty()){
     label(pane,"다른 날로 옮긴 복습",15,mut);gap(pane,6);
     LinearLayout list=compact?pane:scroll(pane);
     for(Round r:moved){
      LinearLayout item=row(list);pad(item,0,14);
      LinearLayout left=fill(item,line(V),1);
      label(left,r.title()+(r.f!=null?"강":""),17,white);
      gap(left,5);label(left,"Day "+r.day()+"   ·   "+stageName(r),15,mut);
      add(item,text(ds(r.date())+" 보기",16,lav,true),W,W);
      item.setOnClickListener(view->focusBoard(r));
      add(list,new View(this),F,1).setBackgroundColor(soft);
     }
    }
   }
   if(!counts.isEmpty()){
    LinearLayout table=add(all,line(V),F,W);pad(table,compact?14:38,22);
    label(table,"휴가 등록 당시 일정 변경",19,white);gap(table,10);
    for(Map.Entry<String,Integer> entry:counts.entrySet()){
     String[] dates=entry.getKey().split("[|]");
     LinearLayout row=row(table);row.setMinimumHeight(dp(48));
     add(row,text(ds(LocalDate.parse(dates[0])),16,mut,false),compact?88:120,W);
     add(row,text("→",18,mut,false),compact?34:58,W);
     fill(row,text(ds(LocalDate.parse(dates[1])),17,white,true),1);
     add(row,text(entry.getValue()+"건",16,lav,true),W,W);
     add(table,new View(this),F,1).setBackgroundColor(soft);
    }
   }
   break;
  }
 }
 void journalIcon(TextView view,int id,int color){
  view.setCompoundDrawables(new Nib(id,color,dp(22)),null,null,null);view.setCompoundDrawablePadding(dp(9));
 }
 String shortTime(int m){return m/60+":"+Data.pad(m%60);}
 int monthRows(LocalDate first){return (first.lengthOfMonth()+first.getDayOfWeek().getValue()%7+6)/7;}
 int tileHeight(int rows){
  int window=getResources().getConfiguration().screenHeightDp;
  int min=Math.max(48,(int)Math.ceil(getResources().getConfiguration().fontScale*36f)+5);
  return Math.max(min,rows==6?48:window<805?49:54);
 }
 String md(LocalDate d){return d.getMonthValue()+"."+d.getDayOfMonth();}
 int studyColor(int minutes,boolean active){
  if(minutes<=0)return active?(light()?0xffdeeeee:0xff232e33):(light()?0xfff7fafc:0xff202328);
  float intensity=(float)Math.sqrt(Math.min(1f,minutes/480f));
  return light()?PaletteBlend.mix(0xffe1f5f3,0xff77bdbb,intensity):PaletteBlend.mix(0xff223035,0xff587d81,intensity);
 }
 void calendar(LinearLayout right){
  LocalDate t=today(),first=month,last=first.withDayOfMonth(first.lengthOfMonth());
  LocalDate ws=t.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
  boolean current=!last.isBefore(ws)&&!first.isAfter(ws.plusDays(6));
  LocalDate focus=current?ws:(last.isBefore(t)?last:first).with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
  LinearLayout h=row(right);
  TextView title=fill(h,text(first.getYear()+"년 "+first.getMonthValue()+"월",compact?20:23,white,true),1);
  title.setSingleLine();title.setEllipsize(TextUtils.TruncateAt.END);
  TextView prev=button(h,"‹",0,()->{month=first.minusMonths(1);home();});
  prev.setContentDescription("이전 달");prev.setTextSize(26);prev.setTypeface(faceFont);
  TextView reset=button(h,"오늘",0,()->{month=t.withDayOfMonth(1);home();});
  reset.setTextColor(current&&t.getMonth()==first.getMonth()?mut:lav);
  TextView next=button(h,"›",0,()->{month=first.plusMonths(1);home();});
  next.setContentDescription("다음 달");next.setTextSize(26);next.setTypeface(faceFont);
  LinearLayout r=add(right,line(H),F,30);
  int warm=light()?0xffa9493f:0xffe9aa99,cool=light()?0xff2c6491:0xffa3c9ed;
  for(int i=0;i<7;i++){
   if(i>0)gap(r,4);
   TextView day=fill(r,text(""+"일월화수목금토".charAt(i),14,i==0?warm:i==6?cool:mut,false),1);
   day.setGravity(Gravity.CENTER);
  }
  int offset=first.getDayOfWeek().getValue()%7,rows=monthRows(first);
  for(int j=0;j<rows;j++){
   LocalDate sunday=first.plusDays(j*7-offset);
   boolean highlighted=sunday.equals(focus);
   r=add(right,line(H),F,tileHeight(rows));gap(right,4);
   for(int i=0;i<7;i++){
    LocalDate d=sunday.plusDays(i);
    boolean in=d.getMonth()==first.getMonth(),now=d.equals(t);
    if(i>0)gap(r,4);
    if(!in&&!highlighted){grow(r);continue;}
    int m=data.total(d);
    boolean recorded=data.pomo.optJSONObject(d.toString())!=null;
    boolean off=data.holiday(d);
    int pigment=now?(light()?0xff186963:0xffa1e0e4):studyColor(m,highlighted);
    int ink=now?(light()?Color.WHITE:0xff102328):!in&&m==0?mut:white;
    if(off&&!now)pigment=light()?0xffe7e3f5:0xff332f48;
    FrameLayout cell=fill(r,new FrameLayout(this),1);
    GradientDrawable tile=shape(pigment,7);
    if(highlighted&&!now)tile.setStroke(Math.max(1,dp(.7f)),light()?0xff509b98:0xff7fb3b7);
    cell.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x4a91cccd),tile,null));
    LinearLayout stack=line(V);stack.setGravity(Gravity.CENTER);cell.addView(stack,F,F);
    String day=in?""+d.getDayOfMonth():d.getMonthValue()+"/"+d.getDayOfMonth();
    int dayInk=now||!in||m>0?ink:i==0?warm:i==6?cool:ink;
    if(off&&m>0)day+=" 휴가";
    TextView date=add(stack,text(day,compact?14:16,dayInk,true),W,W);date.setSingleLine();
    if(off&&m>0)date.setAutoSizeTextTypeUniformWithConfiguration(10,compact?14:16,1,android.util.TypedValue.COMPLEX_UNIT_SP);
    String value=off&&m==0?"휴가":recorded?shortTime(m):"—";
    TextView clock=add(stack,text(value,compact?13:15,now||recorded?ink:mut,false),W,W);
    clock.setFontFeatureSettings("tnum");clock.setSingleLine();if(off&&!now)clock.setTextColor(light()?0xff534483:0xffd2c5ff);else if(!recorded&&!now)clock.setAlpha(.60f);
    if(now){
     View dot=new View(this);dot.setBackground(shape(ink,5));
     FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(dp(5),dp(5),Gravity.TOP|Gravity.END);
     lp.setMargins(0,dp(6),dp(6),0);cell.addView(dot,lp);
    }
    cell.setContentDescription(ds(d)+" "+"일월화수목금토".charAt(i)+"요일"+(now?" 오늘 ":" ")+(off?"휴가 ":"")+(recorded?hm(m):"기록 없음"));
    cell.setSelected(now);
    cell.setOnClickListener(v->showDay(d));
    cell.setOnLongClickListener(v->{week=sunday;selected=d;pickKey="";board();return true;});
   }
  }
  int total=0;for(int i=0;i<7;i++)total+=data.total(focus.plusDays(i));
  LinearLayout foot=add(right,line(H),F,46);
  String period=current?"이번 주":last.isBefore(t)?"마지막 주":"첫 주";
  fill(foot,text(period+"    "+md(focus)+" – "+md(focus.plusDays(6)),compact?14:16,lav,false),1);
  add(foot,text(hm(total),compact?15:17,white,true),W,W);
  foot.setOnClickListener(v->{week=focus;selected=current?t:last.isBefore(t)?last:first;pickKey="";board();});
  foot.setContentDescription(period+" "+hm(total)+" · 주간 복습 보기");
  add(right,new View(this),F,1).setBackgroundColor(soft);
 }
 static class PaletteBlend{
  static int mix(int a,int b,float t){return Color.rgb((int)(Color.red(a)*(1-t)+Color.red(b)*t),(int)(Color.green(a)*(1-t)+Color.green(b)*t),(int)(Color.blue(a)*(1-t)+Color.blue(b)*t));}
 }
 Scene beacon; Agenda agenda;
 LocalDate homeDate,leavePanel;
 void closeLeavePanel(){if(end==0){leavePanel=null;home();}}
 void stopWaves(){if(beacon!=null&&beacon.moon!=null)beacon.moon.animate(false);}
 void updateWaves(){
  if(beacon==null||beacon.moon==null)return;
  PowerManager power=getSystemService(PowerManager.class);
  beacon.moon.animate(resumed&&!dead&&hasWindowFocus()&&end==0
     &&android.animation.ValueAnimator.areAnimatorsEnabled()&&(power==null||!power.isPowerSaveMode()));
 }
 public void onWindowFocusChanged(boolean focused){
  super.onWindowFocusChanged(focused);if(focused)updateWaves();else stopWaves();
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
 boolean pending(Round a,Q q){return Data.pending(data.grade(a,q,a.day()));}
 void reviewLog(Round a){
  LinearLayout wrap=panel(),top=row(wrap),root=line(V);
  ScrollView sc=new ScrollView(this);sc.addView(root);
  AlertDialog dlg=new AlertDialog.Builder(this).setView(wrap).create();
  fill(top,text(a.title()+"   ·   Day "+a.day()+"    복습 기록",20,white,true),1);button(top,"닫기",0,dlg::dismiss);
  gap(wrap,12);fill(wrap,sc,1);
  LinearLayout memo=row(root);EditText note=fill(memo,new EditText(this),1);note.setSingleLine();note.setTextSize(16);note.setMinHeight(dp(56));pad(note,5,6);note.setText(a.r.optString("orbitNote",""));note.setHint("이 회차에 기억할 한 줄");note.setTextColor(white);note.setHintTextColor(mut);note.setTypeface(faceFont);
  
  CheckBox binder=add(memo,new CheckBox(this),W,48);binder.setTypeface(faceFont);binder.setTextColor(white);binder.setText("단권화 확인");JSONObject rd=a.at(a.day(),false);binder.setChecked(rd!=null&&rd.optBoolean("binder"));
  ArrayList<Runnable> commits=new ArrayList<>();
  List<Q> assigned=data.queue(a);
  for(JSONObject p:list(a.f.optJSONArray("patterns"))){
   if(p.optBoolean("archived"))continue;
   gap(root,12);LinearLayout section=add(root,line(V),F,W);section.setBackground(shape(soft,14));pad(section,15,12);
   LinearLayout title=row(section);
   fill(title,text("패턴 "+p.optString("number")+"    "+p.optString("name"),18,white,true),1);
   int total=0,graded=0;for(Q q:assigned)if(q.pid.equals(p.optString("id"))){total++;if(!pending(a,q))graded++;}
   labelSmall(title,graded+" / "+total+" 문항");
   LinearLayout box=line(V);
   String pid=p.optString("id");int count=p.optInt("questionCount",2);
   LinearLayout marks=compact?rail(section):row(section);
   for(int day:DAYS){
    LinearLayout col=compact?add(marks,line(V),120,78):column(marks,1);col.setGravity(Gravity.CENTER);pad(col,4,5);
    col.setBackground(shape(day==a.day()?bg:0,8));int color=day==a.day()?lav:mut;
    add(col,text("Day "+day,14,color,true),W,24);
    StringBuilder score=new StringBuilder();
    JSONObject spec=data.pattern(a.sub(),num(p));JSONArray pages=spec==null?null:spec.optJSONArray("pages");
    int size=pages==null?count:pages.length()-1;
    for(int q=0;q<size;q++){
     String v=data.grade(a,new Q(p,q,0,"",0),day);score.append(v.isEmpty()?"·":v).append("  ");
    }
    add(col,text(size==0?"—":score.toString().trim(),18,white,true),W,30);
   }
   LinearLayout opts=row(section);
   StringBuilder details=new StringBuilder();
   for(Q q:assigned)if(q.pid.equals(pid)&&q.obj()){String g=data.grade(a,q,a.day());details.append(q.text()).append(" ").append(g.isEmpty()?"·":g).append("    ");}
   if(details.length()>0){TextView objective=fill(opts,text(details.toString().trim(),15,lav,false),1);objective.setMaxLines(3);objective.setEllipsize(TextUtils.TruncateAt.END);objective.setOnClickListener(v->objective.setMaxLines(objective.getMaxLines()==3?999:3));}
   else fill(opts,text("예제 기록",14,mut,false),1);
   TextView advanced=button(opts,"상세 설정  ▾",0,()->{});advanced.setTextColor(lav);
   add(section,box,F,W);box.setVisibility(8);advanced.setOnClickListener(v->{boolean open=box.getVisibility()!=0;box.setVisibility(open?0:8);advanced.setText(open?"접기  ▴":"상세 설정  ▾");});
   if(!a.done()&&(a.day()==4||a.day()==7)){
    JSONObject checks=rd==null?null:rd.optJSONObject("objectiveChecks");
    CheckBox check=add(box,new CheckBox(this),F,46);check.setText(a.day()==4?"이번 회차 짝수 완료":"이번 회차 홀수 완료");check.setTextColor(white);
    check.setChecked(checks!=null&&checks.optBoolean(pid));boolean initial=check.isChecked();
    commits.add(()->{if(initial!=check.isChecked()){set(child(a.at(a.day(),true),"objectiveChecks"),pid,check.isChecked());if(check.isChecked())set(p,"objectivePassed",true);}});
   }
   LinearLayout flags=rail(box);
   for(String key:new String[]{"held","corrections","objectivePassed","advancedPassed"}){
    CheckBox c=add(flags,new CheckBox(this),W,48);c.setTypeface(faceFont);c.setText(key.equals("held")?"보류":key.equals("corrections")?"정오표 확인":key.equals("objectivePassed")?"객관식 통과":"2차 연습서 통과");c.setTextColor(white);c.setChecked(p.optBoolean(key));boolean was=c.isChecked();commits.add(()->{if(was!=c.isChecked())set(p,key,c.isChecked());});
   }
   LinearLayout states=rail(box);
   for(String key:new String[]{"objective","advanced"}){
    String[] vals={"미진입","진행 중","완료"};int[] idx={Math.max(0,Arrays.asList(vals).indexOf(p.optString(key)))};
    String name=key.equals("objective")?"객관식":"2차 연습서";
    TextView b=button(states,name+" · "+vals[idx[0]],bg,()->{});b.setOnClickListener(v->menu(name,vals,i->{idx[0]=i;b.setText(name+" · "+vals[i]);}));int initial=idx[0];commits.add(()->{if(idx[0]!=initial)set(p,key,vals[idx[0]]);});
   }
   if(a.day()!=1){
    String[] vals={"미진입","짝수 완료","홀수 완료"};JSONObject progress=rd==null?null:rd.optJSONObject("objectiveProgress");
    int[] sel={progress==null?0:Math.max(0,Arrays.asList(vals).indexOf(progress.optString(pid)))};
    TextView b=button(states,"이번 회차 · "+vals[sel[0]],bg,()->{});b.setOnClickListener(v->menu("객관식",vals,i->{sel[0]=i;b.setText("이번 회차 · "+vals[i]);}));
    int original=sel[0];commits.add(()->{if(sel[0]!=original){set(child(a.at(a.day(),true),"objectiveProgress"),pid,vals[sel[0]]);if(sel[0]>0)set(p,"objectivePassed",true);}});
   }
   gap(box,12);
  }
  gap(wrap,14);button(wrap,"기록 저장",lav,()->{set(a.r,"orbitNote",val(note));set(a.at(a.day(),true),"binder",binder.isChecked());for(Runnable job:commits)job.run();if(save())dlg.dismiss();});dlg.show();
  dlg.getWindow().setBackgroundDrawable(shape(card,20));dlg.getWindow().setLayout(Math.min(dp(830),getResources().getDisplayMetrics().widthPixels-dp(30)),Math.max(dp(220),Math.min(dp(745),frame.getHeight()-dp(48))));dlg.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
 }
 String timeInput(String s){
  if(s.matches("[0-9]{3,4}"))return (s.length()==3?"0":"")+s.substring(0,s.length()-2)+":"+s.substring(s.length()-2);
  return s.matches("[0-9]:[0-9]{2}")?"0"+s:s;
 }
 EditText sleepField(LinearLayout row,String title,String value,String hint){
  LinearLayout col=column(row,1);
  label(col,title,16,mut);gap(col,8);
  EditText e=add(col,new EditText(this),F,W);
  e.setInputType(InputType.TYPE_CLASS_DATETIME|InputType.TYPE_DATETIME_VARIATION_TIME);
  e.setMaxLines(1);e.setHorizontallyScrolling(false);e.setText(value);e.setTextColor(white);e.setTypeface(faceFont);
  e.setHint(hint);e.setHintTextColor(mut);e.setContentDescription(title);e.setGravity(Gravity.CENTER);
  e.setBackground(shape(soft,11));e.setMinHeight(dp(68));e.setTextSize(26);e.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(5)});pad(e,6,8);
  e.setSelectAllOnFocus(true);return e;
 }
 int sleepMinutes(String bed,String wake){
  if(!bed.matches("[0-9]{2}:[0-9]{2}")||!wake.matches("[0-9]{2}:[0-9]{2}"))return -1;
  try{return (int)((Duration.between(LocalTime.parse(bed),LocalTime.parse(wake)).toMinutes()+1440)%1440);}
  catch(Exception e){return -1;}
 }
 void lifeForm(int unused){
  LocalDate day=today();
  JSONObject log=data.logs.optJSONObject(day.toString());if(log==null)log=obj();
  LinearLayout form=panel(),header=row(form);
  TextView title=fill(header,text("수면 기록",23,white,true),1);journalIcon(title,15,lav);
  add(header,text(ds(day)+" 기상 기준",16,mut,false),W,W);
  gap(form,23);LinearLayout row=row(form);
  EditText begin=sleepField(row,"취침 시각",log.optString("bedTime"),"21:30");gap(row,15);
  EditText finish=sleepField(row,"기상 시각",log.optString("wakeTime"),"05:00");
  gap(form,16);TextView info=label(form,"",17,lav);info.setMinHeight(dp(38));
  TextWatcher watcher=new TextWatcher(){
   public void beforeTextChanged(CharSequence c,int a,int b,int d){}
   public void onTextChanged(CharSequence c,int a,int b,int d){}
   public void afterTextChanged(Editable e){
    String a=timeInput(val(begin)),b=timeInput(val(finish));int m=sleepMinutes(a,b);
    info.setText(m<=0?"숫자만 입력해도 돼요.  2130, 0500":(a.compareTo(b)>0?"전날 취침":"당일 취침")+"   ·   "+hm(m)+" 수면");
   }
  };begin.addTextChangedListener(watcher);finish.addTextChangedListener(watcher);watcher.afterTextChanged(null);
  AlertDialog dialog=popup(form,460);gap(form,14);
  Runnable store=()->{
   String a=timeInput(val(begin)),b=timeInput(val(finish));int m=sleepMinutes(a,b);
   if(m<=0){info.setText("서로 다른 시각을 24시간제로 입력하세요.");return;}
   LocalTime x=LocalTime.parse(a),y=LocalTime.parse(b);
   if(day.atTime(y).isAfter(LocalDateTime.now())){info.setText("기상 시각이 현재보다 늦어요.");return;}
   JSONObject o=child(data.logs,day.toString());set(o,"bedTime",a);set(o,"wakeTime",b);set(o,"bedDateType",x.isAfter(y)?"prev":"same");set(o,"wakeDate",day.toString());set(o,"bedDate",(x.isAfter(y)?day.minusDays(1):day).toString());set(o,"updatedAt",System.currentTimeMillis());
   evaluate("sleep");if(!save())return;dialog.dismiss();toast("수면 기록 저장 · "+hm(m));
  };
  confirmButtons(form,"취소","수면 저장",dialog::dismiss,store);
  begin.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_NEXT);
  finish.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE);
  finish.setOnEditorActionListener((v,i,e)->{if(i==6){store.run();return true;}return false;});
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
  new AlertDialog.Builder(this).setTitle(ds(d)+"   "+hm(data.total(d))).setMessage(s.length()==0?"기록이 없어요.":s.toString()).setNegativeButton("일기 편집",(v,i)->editLife(d)).setNeutralButton("공부 기록 편집",(v,i)->manualDay(d)).setPositiveButton("닫기",null).show();
 }
 boolean addLine(String msg){return addLine(today(),msg);}
 boolean addLine(LocalDate day,String msg){
  if(msg.trim().isEmpty())return false;
  JSONObject log=child(data.logs,day.toString());String time=LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm",Locale.US));
  String old=log.optString("diary",log.optString("note",""));long updated=log.optLong("updatedAt");JSONArray list=arr(log,"quickEntries");
  list.put(obj("id",uid(),"text",msg,"createdAt",now(),"time",time));
  String merged=(old.isEmpty()?"":old+"\n")+"["+time+"] "+msg;
  set(log,"diary",merged);set(log,"note",merged);set(log,"updatedAt",System.currentTimeMillis());
  if(!save()){list.remove(list.length()-1);set(log,"diary",old);set(log,"note",old);set(log,"updatedAt",updated);return false;}
  toast("오늘의 한 줄을 저장했어요.");return true;
 }
 void jot(){LinearLayout b=panel();EditText e=entry(b,"오늘의 한 줄","");AlertDialog d=popup(b,490);button(b,"저장",lav,()->{if(addLine(val(e)))d.dismiss();});}
 LocalDate selected,homeWeek;
 int boardY;LocalDate previousDay;void board(){if(!flushPages())return;
  base("week");LocalDate t=today();
  if(selected==null||selected.isBefore(week)||selected.isAfter(week.plusDays(6)))selected=t.isBefore(week)||t.isAfter(week.plusDays(6))?week:t;
  List<Round> rs=data.range(week,week.plusDays(6));chosen=null;
  for(Round a:rs)if(a.key().equals(pickKey)){selected=a.date();chosen=a;}
  LinearLayout head=compact?rail(body):row(body);
  if(!compact){pad(head,getResources().getConfiguration().screenWidthDp<1150?20:42,6);head.setMinimumHeight(dp(84));}
  add(head,text("에빙하우스 복습",compact?21:30,white,true),W,66);gap(head,20);button(head,"‹",0,()->{pickKey="";week=week.minusWeeks(1);board();});
  button(head,ds(week)+" – "+ds(week.plusDays(6)),0,()->{thisWeek();selected=t;pickKey="";board();});
  button(head,"›",0,()->{pickKey="";week=week.plusWeeks(1);board();});gap(head,14);
  button(head,"오늘",0,()->{thisWeek();selected=t;pickKey="";board();}).setTextColor(mut);
  List<Round> late=data.range(null,t.minusDays(1));late.removeIf(Round::done);
  if(!compact)grow(head);
  outline(head,"↔  여러 건 이동",()->menu("일정 관리",new String[]{"선택한 주 이동 대상 고르기","밀린 복습 이동  ·  "+late.size()+"건","미완료 전체 재배치","휴가 관리"},i->{
   List<Round> options=new ArrayList<>(i==0?rs:late);options.removeIf(Round::done);
   if(i==3)holidays();else if(i==2)redistribute();else if(options.isEmpty())toast("옮길 복습이 없어요.");else multiMove(options);
  }));gap(head,12);outline(head,"＋  복습 등록",this::registerMenu);add(body,new View(this),F,1).setBackgroundColor(soft);
  LinearLayout days=add(body,line(H),F,compact?92:84);
  for(int i=0;i<7;i++){
   LocalDate date=week.plusDays(i);boolean on=date.equals(selected),now=date.equals(t);
   int n=0,done=0;for(Round entry:rs)if(entry.date().equals(date)){n++;if(entry.r.optBoolean("isCompleted"))done++;}
   if(i>0)add(days,new View(this),1,F).setBackgroundColor(soft);
   LinearLayout dayCell=fill(days,line(V),1);dayCell.setGravity(Gravity.CENTER);
   dayCell.setBackgroundColor(on?(light()?0xffd6eeee:0xff222e32):bg);
   int caption=on?lav:i==0?sun:i==6?blue:mut;
   String dow=String.valueOf("일월화수목금토".charAt(i));
   LinearLayout pair=fill(dayCell,line(compact?V:H),1);pair.setGravity(Gravity.CENTER);
   add(pair,text(""+date.getDayOfMonth(),compact?23:32,on?lav:white,false),W,W);
   if(!compact)gap(pair,12);
   LinearLayout side=add(pair,line(V),W,W);
   add(side,text(dow+(now?" · 오늘":""),compact?13:16,caption,false),W,W);
   boolean off=data.holiday(date);
   String progress=n==0?"—":done==n?n+"건 완료":done==0?n+"건":done+" / "+n+" 완료";
   gap(side,3);add(side,text(off?"휴가"+(n>0?" · "+n+"건":""):progress,compact?12:14,off?(light()?0xff534483:0xffd2c5ff):mut,off),W,W);
   add(dayCell,new View(this),F,3).setBackgroundColor(on?lav:soft);
   dayCell.setContentDescription(ds(date)+" "+dow+"요일 "+(now?"오늘 ":"")+(off?"휴가 ":"")+n+"건 중 "+done+"건 완료");dayCell.setSelected(on);
   dayCell.setOnClickListener(v->{selected=date;pickKey="";board();});
  }
  List<Round> day=new ArrayList<>();for(Round row:rs)if(row.date().equals(selected))day.add(row);day.sort(Comparator.comparingInt(a->a.key().equals(timerKey)?0:a.done()?2:1));int n=day.size(),complete=0;
  for(Round a:day)if(a.r.optBoolean("isCompleted"))complete++;
  if(chosen==null&&n>0)chosen=day.get(0);
  LinearLayout wrap=compact?scroll(body):fill(body,line(H),1);
  boolean dayOff=data.holiday(selected)&&n==0;
  LinearLayout pane=compact?add(wrap,line(V),F,dayOff?W:Math.min(330,85*n+80)):fill(wrap,line(V),1);
  pane.setBackgroundColor(card);pad(pane,compact?10:24,15);
  LinearLayout all=compact?wrap:scroll(fill(wrap,line(V),2.06f));
  LinearLayout hero=add(all,line(V),F,compact?218:241);pad(hero,compact?16:39,20);
  Scene sky=new Scene(this,"bay"+(n==0?0:Math.round(8f*complete/n)));sky.n=n;sky.done=complete;sky.seed=selected.toEpochDay();hero.setBackground(sky);
  LinearLayout names=row(pane);fill(names,text((selected.equals(t)?"오늘":ds(selected))+(dayOff?"   휴가":"   "+n+"건"),21,white,true),1);
  if(!late.isEmpty())button(names,"밀림 "+late.size(),0,()->choose(late,false)).setTextColor(sun);
  if(dayOff)button(names,"휴가 관리",0,this::holidays).setTextColor(lav);
  else add(names,text("완료 "+complete+"건",15,lav,false),W,46);
  gap(pane,8);
  if(dayOff){
   label(hero,ds(selected)+"   ·   휴가",18,0xffc4e9ec);gap(hero,12);
   label(hero,"예정된 복습이 없어요",compact?22:27,Color.WHITE);gap(hero,22);
   nextReview(hero,selected,true);leaveDetails(pane,all,selected);sync();return;
  }
  LinearLayout cards=scroll(pane);
  if(!selected.equals(previousDay))boardY=0;previousDay=selected;
  if(!compact){ScrollView sc=(ScrollView)cards.getParent();int keep=boardY;sc.post(()->sc.scrollTo(0,keep));sc.setOnScrollChangeListener((v,x,y,ox,oy)->{if(v.isAttachedToWindow())boardY=y;});}
  for(Round a:day){
   boolean on=chosen!=null&&a.key().equals(chosen.key()),active=a.key().equals(timerKey),skipped=a.r.optBoolean("isSkipped");
   LinearLayout r=row(cards);r.setMinimumHeight(dp(78));pad(r,8,8);
   r.setBackground(shape(on?(light()?0xffdceeee:0xff283339):card,9));
   add(r,new View(this),3,49).setBackgroundColor(on?lav:0);gap(r,12);
   LinearLayout words=fill(r,line(V),1);
   String name=a.title()+(a.f==null?"":"강");
   TextView title=label(words,name,18,on?lav:white);title.setMaxLines(2);title.setEllipsize(TextUtils.TruncateAt.END);
   List<Q> set=data.queue(a);int marked=0;for(Q q:set)if(!pending(a,q))marked++;
   gap(words,4);label(words,"Day "+a.day()+"    ·    "+stageName(a),15,mut);
   String status=skipped?"건너뜀":a.done()?"완료":active?"집중 중":marked>0?"진행 중":"대기";
   LinearLayout state=add(r,line(V),W,W);state.setGravity(Gravity.END);
   add(state,text(status,15,active||on?lav:a.done()?mint:mut,true),W,W);
   if(!a.done()&&!set.isEmpty()&&(active||marked>0)){gap(state,4);add(state,text(marked+" / "+set.size()+" 문항",13,mut,false),W,W);}
   if(on)r.post(()->{
    ScrollView sc=(ScrollView)cards.getParent();
    if(r.getTop()<sc.getScrollY())sc.scrollTo(0,r.getTop());
    else if(r.getBottom()>sc.getScrollY()+sc.getHeight())sc.scrollTo(0,r.getBottom()-sc.getHeight());
   });
   r.setSelected(on);r.setContentDescription(name+" · Day "+a.day()+" · "+status+" · 상세 보기");
   r.setOnClickListener(v->{pickKey=a.key();board();});
   gap(cards,3);add(cards,new View(this),F,1).setBackgroundColor(soft);
  }
  if(chosen==null){label(hero,ds(selected)+"   ·   복습 일정이 없어요",21,Color.WHITE);return;}
  Round a=chosen;List<Q> tasks=data.queue(a);int done=0,ex=0,exdone=0;Q first=null;
  for(Q q:tasks){boolean graded=!pending(a,q);if(!q.obj()){ex++;if(graded)exdone++;}if(graded)done++;else if(first==null)first=q;}
  Q open=readingTask(a,tasks);
  Q focus=open!=null?open:first==null?(tasks.isEmpty()?null:tasks.get(0)):first;
  palette(false);
  label(hero,(a.sub().equals(FIN)?"재무회계":a.sub().equals(COST)?"원가관리회계":a.sub())+"     /     "+a.l.optString("title")+"     /     Day "+a.day(),17,lav);
  gap(hero,12);
  TextView topic=label(hero,focus==null?a.title():data.pattern(a.sub(),focus.n).optString("title"),compact?21:30,white);topic.setMaxLines(2);topic.setEllipsize(TextUtils.TruncateAt.END);topic.setMaxWidth(dp(560));topic.getLayoutParams().width=W;
  gap(hero,10);label(hero,a.done()?"복습 종료":focus==null?(a.day()==14?"다시 풀 문항이 없어요. 이전 채점을 확인하세요.":a.f!=null?"이 회차에 해당하는 문항이 없어요.":stageName(a)):first==null&&open==null?"전체 문항 기록 완료":"패턴 "+Data.pad(focus.n)+"    ·    "+focus.text()+"    ·    PDF "+focus.page+"쪽",16,white);
  grow(hero);LinearLayout main=rail(hero);
  if(tasks.isEmpty()&&a.f!=null&&!a.done()){button(main,"복습 기록 확인",lav,()->reviewLog(a));gap(main,10);}
  if(!tasks.isEmpty()){
   if(!a.done()){
    boolean readOnly=first==null&&open==null;
    TextView startButton=button(main,readOnly?"다시 보기":open!=null?"이어서 풀기":"복습 시작",lav,()->{
     if(readOnly)openAt(a,tasks,0);else openRound(a);
    });
    startButton.setMinWidth(dp(136));startButton.setTextSize(18);gap(main,12);
   }
   outline(main,"복습표",()->{review=a;queue=tasks;batch();});gap(main,12);
  }
  if(!a.done())outline(main,"일정 이동",()->move(a));
  palette(light());
  LinearLayout more=add(all,line(V),F,W);pad(more,compact?12:35,11);
  LinearLayout titleRow=row(more),actions=line(H);
  if(!tasks.isEmpty()){
   fill(titleRow,text("패턴별 진도    "+done+" / "+tasks.size(),20,white,true),1);
   labelSmall(titleRow,"예제 "+exdone+"/"+ex+(tasks.size()>ex?"     객관식 "+(done-exdone)+"/"+(tasks.size()-ex):""));
  }else fill(titleRow,text("회차 관리",20,white,true),1);
  button(actions,"수강 관리",0,()->courseActions(a));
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
    button(actions,mins+"분",0,()->menu("누적 복습 "+mins+"분",new String[]{"이 회차 시간 초기화"},i->resetCycle(a))).setTextColor(mut);
   }
  }
  gap(actions,8);button(actions,a.r.optBoolean("isSkipped")?"건너뛰기 취소":a.done()?"완료 취소":"복습 완료",soft,()->finishReview(a));
  gap(more,5);
  if(!tasks.isEmpty()){
   Map<Integer,List<Q>> groups=new LinkedHashMap<>();
   for(Q q:tasks)groups.computeIfAbsent(q.n,x->new ArrayList<>()).add(q);
   for(List<Q> group:groups.values()){
    Q q=group.get(0);int marks=0,index=-1;
    for(Q item:group){if(!pending(a,item))marks++;else if(index<0)index=tasks.indexOf(item);}
    boolean continuing=open!=null&&open.n==q.n;
    final int dest=continuing?tasks.indexOf(open):index<0?tasks.indexOf(q):index;
    LinearLayout row=row(more);boolean here=focus.n==q.n&&(first!=null||open!=null)&&!a.done();
    row.setBackground(shape(here?soft:0,6));pad(row,9,0);fill(row,text(Data.pad(q.n)+"      "+data.pattern(a.sub(),q.n).optString("title"),16,here?lav:marks==group.size()?mut:white,here),1);
    String action=continuing?open.text()+" 계속":marks==group.size()?"완료":here?tasks.get(dest).text()+"부터 풀기":(group.size()-marks)+"문항 남음";
    TextView destLabel=add(row,text(action,15,marks==group.size()?mint:here?lav:mut,here),W,W);
    row.setMinimumHeight(dp(48));row.setContentDescription(patternTitle(a,q)+" · "+action+" · 문제 열기");
    row.setOnClickListener(v->openAt(a,tasks,dest));add(more,new View(this),F,1).setBackgroundColor(soft);
   }
  }
  gap(more,10);HorizontalScrollView strip=add(more,new HorizontalScrollView(this),F,W);strip.addView(actions);
  sync();
 }
 void labelSmall(LinearLayout r,String message){add(r,text(message,14,mut,false),W,42);}
 String stageName(Round a){return a.f==null?"일반 복습":a.day()==1?"패턴 예제":a.day()==4?"짝수 객관식":a.day()==7?"홀수 객관식":a.day()==14?"재풀이":"누적 복습";}
 String patternTitle(Round a,Q q){
  JSONObject pattern=data.pattern(a.sub(),q.n);
  return (q.n>100?"별도":"패턴 "+Data.pad(q.n))+"    "+(pattern==null?"":pattern.optString("title"));
 }
 void openAt(Round a,List<Q> tasks,int dest){
  if(end>0&&!a.key().equals(timerKey)){ask("집중 전환","현재 집중을 종료하고 이 복습을 열까요?","전환",()->{stop(false);openAt(a,tasks,dest);});return;}
  // Opening a pattern or a review-table question is navigation, even after linking a PDF.
  autoStart=false;review=a;queue=tasks;jump(dest);
 }
 void finishReview(Round a){if(a.f==null){ordinaryDone(a);return;}
  int left=0;for(Q q:data.queue(a))if(pending(a,q))left++;
  ask(a.done()?"미완료로 바꿀까요?":"이 회차를 완료할까요?",a.title()+"　Day "+a.day()+(left>0?"\n미입력 "+left+"문항":""),"확인",()->{if(a.key().equals(timerKey))stop(false);new Records(data).result(a,a.done()?"undo":"mid");save();pickKey=a.key();board();});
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
  menu("별도 논점  ·  Day 4, 7, 14",items,i->{try{data.register(s,items[i],101+i,101+i,today());save();thisWeek();selected=data.adjust(today().plusDays(3));week=selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey="";board();}catch(Exception e){toast(e.getMessage());}});
 }
 void register(String s){
  LinearLayout form=panel();label(form,s+" 수강 완료 · 복습 등록",22,white);gap(form,15);
  EditText name=entry(form,"강의 범위","");name.setHintTextColor(mut);name.setHint("예) 1–4강");name.setMinHeight(dp(48));
  ArrayList<Integer> ids=new ArrayList<>();ArrayList<String> choices=new ArrayList<>();Set<Integer> used=data.used(s);
  LocalDate[] course={today()};TextView date=button(form,ds(today())+" 수강 ▾",soft,()->{});date.setOnClickListener(v->pickDate(course[0],"수강 날짜",d->{course[0]=d;date.setText(ds(d)+" 수강 ▾");}));
  int pre=0;for(int i=1;i<=(s.equals(FIN)?70:35);i++)if(!used.contains(i)){if(i==pat&&s.equals(sub))pre=ids.size();ids.add(i);choices.add(Data.pad(i)+"   "+data.pattern(s,i).optString("title"));}
  if(ids.isEmpty()){toast("등록할 패턴이 없어요.");return;}
  Spinner a=new Spinner(this),b=new Spinner(this);
  for(Spinner x:new Spinner[]{a,b}){label(form,x==a?"시작 패턴":"마지막 패턴",15,mut);x.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,choices){
   TextView make(int pos,boolean list){
    TextView item=text(choices.get(pos)+(list?"":"   ▾"),17,white,false);pad(item,12,9);item.setMinHeight(dp(52));item.setBackgroundColor(list?card:soft);return item;
   }
   public View getView(int pos,View v,ViewGroup parent){return make(pos,false);}
   public View getDropDownView(int pos,View v,ViewGroup parent){return make(pos,true);}
  });x.setContentDescription(x==a?"시작 패턴":"마지막 패턴");x.setPopupBackgroundDrawable(shape(card,10));x.setBackground(shape(soft,10));add(form,x,F,W);gap(form,10);x.setSelection(pre);}
  TextView preview=label(form,"",15,lav);
  AdapterView.OnItemSelectedListener update=new AdapterView.OnItemSelectedListener(){public void onNothingSelected(AdapterView<?> v){}public void onItemSelected(AdapterView<?> v,View view,int pos,long id){
   int lo=ids.get(a.getSelectedItemPosition()),hi=ids.get(b.getSelectedItemPosition());if(v==a&&hi<lo){b.setSelection(pos);return;}
   if(hi<lo){a.setSelection(pos);return;}
   int count=0;for(int n=lo;n<=hi;n++){if(used.contains(n)){preview.setText("이미 등록한 패턴 "+Data.pad(n)+"을 제외해 주세요.");return;}count+=data.pattern(s,n).optJSONArray("pages").length()-1;}preview.setText("패턴 "+lo+"–"+hi+"   ·   예제 "+count+"문제");
  }};
  a.setOnItemSelectedListener(update);b.setOnItemSelectedListener(update);
  gap(form,14);AlertDialog dlg=popup(form,580);
  confirmButtons(form,"나중에","등록",dlg::dismiss,()->{try{int lo=ids.get(a.getSelectedItemPosition()),hi=ids.get(b.getSelectedItemPosition());String t=name.getText().toString().trim().replaceFirst("(?<=[0-9]) *강$","").trim();
   data.register(s,t.isEmpty()?lo==hi?Data.pad(lo):Data.pad(lo)+"–"+Data.pad(hi):t,lo,hi,course[0]);
   if(!save()){data.lectures.remove(data.lectures.length()-1);data.records.remove(data.records.length()-1);return;}
   dlg.dismiss();selected=data.adjust(course[0]);week=selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
   JSONObject registered=data.lectures.getJSONObject(data.lectures.length()-1);
   pickKey=registered.optString("id")+":"+registered.getJSONArray("reviews").getJSONObject(0).optString("id");board();}catch(Exception e){toast(e.getMessage());}});
 }
 int weekShift;
 LinearLayout column(LinearLayout r,float weight){LinearLayout col=line(V);r.addView(col,lp(0,W,weight));return col;}
 void report(){if(!flushPages())return;
  base("report");LinearLayout l=scroll(body);pad(l,compact?0:18,6);
  LocalDate first=today().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY)).plusWeeks(weekShift),last=first.plusDays(6),until=last.isAfter(today())?today():last;
  LinearLayout head=compact?rail(l):row(l);add(head,text("성장 리포트",30,white,true),W,70);gap(head,18);
  button(head,"‹",0,()->{weekShift--;report();});button(head,ds(first)+" — "+ds(last),0,()->{weekShift=0;report();});
  button(head,"›",0,()->{if(weekShift<0){weekShift++;report();}}).setEnabled(weekShift<0);if(!compact)grow(head);labelSmall(head,ds(until)+" 기록까지 반영");
  int lect=0,rev=0,days=0,best=0;LocalDate peak=null;
  Map<String,Integer> sums=new LinkedHashMap<>();
  for(int i=0;i<7;i++){
   LocalDate d=first.plusDays(i);if(d.isAfter(until))break;
   int a=data.minutes(d,"lecture"),b=data.minutes(d,"review");lect+=a;rev+=b;if(a+b>0)days++;
   if(a+b>best){best=a+b;peak=d;}
   JSONObject day=data.pomo.optJSONObject(d.toString());if(day!=null)for(JSONObject t:list(day.optJSONArray("timestamps")))sums.merge(t.optString("subject","미지정"),t.optInt("minutes"),Integer::sum);
  }
  int total=lect+rev;
  gap(l,18);LinearLayout pair=add(l,line(compact?V:H),F,W);pair.setGravity(Gravity.TOP);
  LinearLayout chart=compact?add(pair,line(V),F,W):column(pair,1.49f);if(!compact){gap(pair,22);add(pair,new View(this),1,F).setBackgroundColor(soft);gap(pair,30);}else gap(pair,15);
  LinearLayout info=compact?add(pair,line(V),F,W):column(pair,1);
  LinearLayout title=row(chart);fill(title,text("하루 공부시간",23,white,true),1);
  add(title,text("●  강의 수강    ",15,lav,false),W,54);add(title,text("●  복습·자습",15,light()?0xff6958a9:0xffb9abfb,false),W,54);
  gap(chart,16);plot(chart,first,7,false);gap(chart,16);
  label(chart,peak==null?"이 주에 기록된 공부시간이 없어요.":ds(peak)+"에 가장 오래 집중했어요.   "+hm(best),16,mut);
  if(peak!=null){
   gap(chart,8);int m=data.minutes(peak,"lecture"),n=data.minutes(peak,"review");
   label(chart,"이날 강의 "+hm(m)+"과 복습·자습 "+hm(n)+"을 기록했어요.",16,mut);
  }
  gap(chart,18);metric(chart,weekShift==0?"이번 주 복습·자습 비중":"주간 복습·자습 비중",percent(rev,total));metric(chart,"공부한 날 평균   ·   "+days+"일 기준",days==0?"—":hm(Math.round(total/(float)days)));
  LinearLayout sky=add(info,line(V),F,215);sky.setBackground(new Scene(this,"rise"+days));pad(sky,24,22);palette(false);
  label(sky,weekShift==0?"이번 주 순공":"주간 순공",18,white);gap(sky,10);
  SpannableString amount=new SpannableString(hm(total));
  for(int j=0;j<amount.length();j++)if(!Character.isDigit(amount.charAt(j)))amount.setSpan(new android.text.style.RelativeSizeSpan(.49f),j,j+1,Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
  TextView headline=label(sky,"",compact?36:44,white);headline.setText(amount);
  grow(sky);label(sky,"강의 수강   "+hm(lect)+"      복습·자습   "+hm(rev),16,white);palette(light());
  gap(info,22);label(info,"과목별 기록",21,white);gap(info,6);
  if(sums.isEmpty())label(info,"기록 없음",15,mut);
  for(Map.Entry<String,Integer> e:sums.entrySet())metric(info,e.getKey(),percent(e.getValue(),total)+"      "+hm(e.getValue()));
  gap(info,22);label(info,"복습 일정",21,white);gap(info,6);
  List<Round> due=data.range(first,until);int count=0;for(Round a:due)if(a.r.optBoolean("isCompleted"))count++;
  metric(info,ds(until)+"까지 예정된 회차",count+" / "+due.size()+" 완료");
  LocalDate next=until.plusDays(1);metric(info,ds(next)+" 예정",data.range(next,next).size()+"건");
  LinearLayout foot=row(info);grow(foot);button(foot,"주간 복습 보기    →",0,()->{week=first;selected=until;pickKey="";board();}).setTextColor(lav);
 }
 String percent(int a,int b){return b<=0?"—":Math.round(100f*a/b)+"%";}
 void metric(LinearLayout parent,String name,String value){LinearLayout r=row(parent);fill(r,text(name,16,white,false),1);add(r,text(value,16,lav,true),W,48);add(parent,new View(this),F,1).setBackgroundColor(soft);}
 public void onRequestPermissionsResult(int req,String[] p,int[] result){super.onRequestPermissionsResult(req,p,result);if(req==36&&end>0)FocusAlarm.schedule(this,end);}
 protected void onNewIntent(Intent intent){super.onNewIntent(intent);}
 int rangeDays=7;
 void plot(LinearLayout box,LocalDate first,int n,boolean rest){
  HorizontalScrollView h=add(box,new HorizontalScrollView(this),F,compact?232:rest?223:360);h.setFillViewport(true);
  h.addView(new Trend(this,first,n,rest),dp(60+64*n),-1);
  h.post(()->h.fullScroll(View.FOCUS_RIGHT));
 }
 int recoveryChoice;
 void recovery(){if(!flushPages())return;
  base("rest");LinearLayout l=scroll(body);pad(l,compact?0:18,4);
  LinearLayout pageTitle=row(l);fill(pageTitle,text("회복지원",30,white,true),1);
  button(pageTitle,"자동 감지 기준",0,this::rules).setTextColor(mut);gap(l,16);
  String[] items={"시작이 어려울 때","흐름이 끊겼을 때"};
  String[] main={"첫 번째 조건만 읽어봐요.","마지막으로 읽은 줄을 찾아요."};
  String[] tips={"교재를 펼치고 숫자 하나에 밑줄을 그어 보세요.","이미 푼 부분은 두고 다음 계산 한 줄만 적어 보세요."};
  LinearLayout pair=add(l,line(compact?V:H),F,W);pair.setGravity(Gravity.TOP);
  LinearLayout choices=compact?add(pair,line(V),F,W):column(pair,1);
  gap(choices,6);label(choices,"지금 어떤 상태인가요?",21,white);gap(choices,12);
  for(int i=0;i<items.length;i++){
   int j=i;boolean on=recoveryChoice==j;
   TextView t=button(choices,items[i],on?soft:0,()->{recoveryChoice=j;recovery();});
   t.setTextSize(17);t.setGravity(Gravity.CENTER_VERTICAL);t.setSelected(on);t.setTextColor(on?lav:white);t.setMinHeight(dp(63));
   add(choices,new View(this),F,1).setBackgroundColor(soft);
  }
  button(choices,"한 줄 남기기    ↗",0,this::jot).setTextColor(lav);
  gap(pair,compact?8:32);
  LinearLayout right=compact?add(pair,line(V),F,W):column(pair,1.98f);
  LinearLayout quiet=add(right,line(V),F,compact?230:263);quiet.setBackground(new Scene(this,"rest"));pad(quiet,compact?18:34,24);palette(false);
  label(quiet,"지금 할 일 하나",16,lav);gap(quiet,19);
  label(quiet,main[recoveryChoice],compact?21:27,white);gap(quiet,13);
  TextView hint=label(quiet,tips[recoveryChoice],16,white);hint.setLineSpacing(dp(6),1);hint.getLayoutParams().width=W;hint.setMaxWidth(dp(compact?255:365));
  Round last=roundByKey(end>0?timerKey:prefs.getString("lastReview",""));
  boolean back=last!=null&&!last.done();
  LinearLayout actions=row(right);actions.setBackgroundColor(0xff161e26);pad(actions,compact?12:24,12);
  LinearLayout place=fill(actions,line(V),1);
  label(place,back?"이어서 풀 곳":end>0?"진행 중인 집중":"오늘 순공",14,mut);gap(place,3);
  String resumeAt=end>0?timerSub+"   ·   "+mode(timerType):hm(data.total(today()));
  if(back){
   resumeAt=last.title()+"   ·   Day "+last.day();
   List<Q> tasks=data.queue(last);Q here=readingTask(last,tasks);
   if(here==null)for(Q q:tasks)if(pending(last,q)){here=q;break;}
   if(here!=null)resumeAt=last.sub()+"   ·   패턴 "+Data.pad(here.n)+"   ·   "+here.text();
  }
  TextView pointer=label(place,resumeAt,17,white);pointer.setMaxLines(2);pointer.setEllipsize(TextUtils.TruncateAt.END);
  button(actions,end>0?"공부 이어가기  →":back?"복습 이어가기  →":"공부방으로  →",lav,()->{
   LocalDateTime now=LocalDateTime.now();String which=recoveryChoice==0?"delay":"unexpected";
   JSONObject support=data.root.optJSONObject("recoverySupport");
   List<JSONObject> history=support==null?Collections.emptyList():list(support.optJSONArray("events"));
   boolean duplicate=false;
   if(!history.isEmpty()){
    JSONObject prev=history.get(history.size()-1);
    duplicate=prev.optLong("minute") == Continuity.minute(now.toLocalDate(),now.toLocalTime().toString())&&prev.optBoolean("manual")&&prev.optString("manualEntries").contains(which);
   }
   if(!duplicate){new Continuity(data).event(now,new JSONArray(),which);save();}
   if(end>0)resume();else if(back)openRound(last);else home();
  });
  palette(light());gap(l,18);
  LinearLayout chart=add(l,panel(),F,W),head=compact?rail(chart):row(chart);
  add(head,text("평소와 변수일의 공부시간",20,white,true),W,W);if(!compact)grow(head);
  for(int n:new int[]{4,7,14}){gap(head,5);button(head,n+"일",rangeDays==n?lav:0,()->{rangeDays=n;recovery();});}
  LinearLayout key=rail(chart);add(key,text("●  사용 전     ",15,mut,true),W,36);add(key,text("●  사용 이후     ",15,lav,true),W,W);add(key,text("┄  미사용 가정",15,sun,true),W,W);
  plot(chart,today().minusDays(rangeDays-1),rangeDays,true);
  label(chart,"점선은 설정에 따른 추정치예요. 날짜를 누르면 실제 기록과 비교할 수 있어요.",15,mut);
  gap(l,18);events(l);
 }
 void startFocus(String key){if(end>0||!retryFocus())return;leavePanel=null;timerKey=key;timerSub=sub;timerType=kind;start=System.currentTimeMillis();end=start+duration*60000L;timerId=uid();prefs.edit().putLong("start",start).putLong("end",end).putString("round",key).putString("type",kind).putString("sub",sub).putString("id",timerId).apply();FocusAlarm.schedule(this,end);sync();}
 boolean retryFocus(){
  if(!prefs.contains("unwrittenEnd"))return true;
  if(!save())return false;
  prefs.edit().remove("unwrittenEnd").remove("unwrittenDone").putLong("end",0).putLong("start",0).putString("round","").apply();
  return true;
 }
 void stop(boolean completed){
  autoStart=false;if(end==0)return;
  long stopAt=prefs.getLong("unwrittenEnd",Math.min(end,System.currentTimeMillis()));
  boolean done=prefs.getBoolean("unwrittenDone",completed);
  prefs.edit().putLong("unwrittenEnd",stopAt).putBoolean("unwrittenDone",done).commit();
  data.focus(start,stopAt,timerSub,timerType,timerId,done,timerKey);evaluate("study");
  boolean stored=retryFocus();
  end=0;start=0;timerKey="";FocusAlarm.schedule(this,0);sync();
  if(stored)Continuation.schedule(this);
 }
 void enroll(String subject){
  if(subject.equals(FIN)||subject.equals(COST))register(subject);else normalForm(subject);
 }
 void timeUp(){
  if(end==0)return;
  String k=timerKey,subject=timerSub,type=timerType;long due=end;
  stop(true);
  if(!screen.equals("reader"))redrawPage();
  FocusAlarm.chime(this,due);
  LinearLayout box=panel();label(box,"집중 완료",24,white);gap(box,10);
  label(box,subject+"   ·   "+mode(type),17,mut);gap(box,18);AlertDialog dlg=popup(box,460);
  button(box,"다음 집중   ·   "+duration+"분",lav,()->{dlg.dismiss();if(end!=0)return;
   if(!k.isEmpty()){Round a=roundByKey(k);if(a==null||a.done()){toast("이미 끝난 복습이에요.");return;}}
   kind=type;sub=subject;startFocus(k);if(!screen.equals("reader"))redrawPage();
  });
  gap(box,8);
  if(type.equals("lecture"))button(box,"강의 완료 · 복습 등록",soft,()->{dlg.dismiss();enroll(subject);});
  else if(!k.isEmpty())button(box,"복습 진도 확인",soft,()->{dlg.dismiss();Round a=roundByKey(k);if(a!=null)focusBoard(a);});
  button(box,"닫기",0,dlg::dismiss);
 }
 void timerActions(){
  if(end==0){if(screen.equals("reader")&&review!=null&&review.done()){toast("완료한 회차입니다.");return;}startFocus(screen.equals("reader")&&review!=null?review.key():"");if(!screen.equals("reader"))home();return;}
  String s=timerSub;boolean lecture=timerType.equals("lecture");
  menu(timerSub+" "+mode(timerType)+" 종료",lecture?new String[]{"강의 완료 · 복습 등록","다른 일로 종료"}:new String[]{"집중 종료"},i->{if(end==0)return;stop(false);if(!screen.equals("reader"))redrawPage();if(i==0&&lecture)enroll(s);});
 }
 TextView exitReader;
 void sync(){
  if(screen.equals("reader")&&exitReader!=null)exitReader.setText(end>0?"종료":review!=null?"복습 목록":objective()?"내 교재":"수강 등록");
  long n=end>0?Math.max(0,(end-System.currentTimeMillis()+999)/1000):duration*60;
  String state=end>0?timerType.equals("lecture")?"강의 수강":timerKey.isEmpty()?"자습":"복습":review!=null&&screen.equals("reader")?"복습":kind.equals("lecture")?"강의 수강":"자습";
  if(clock!=null)clock.setText((screen.equals("home")?"":end>0?"●   "+(timerKey.isEmpty()?state:"복습")+" 중     ":state+" 시작    ")+Data.pad((int)n/60)+":"+Data.pad((int)n%60));
  updateWaves();
  if(screen.equals("home")&&agenda!=null){agenda.update(LocalDateTime.now());if(resumed&&beacon!=null)beacon.invalidateSelf();}
 }
 boolean resumed;static volatile boolean visible;
 final Runnable tick=new Runnable(){public void run(){
  if(dead||!resumed)return;
  if(work==null&&screen.equals("home")&&!today().equals(homeDate)){month=today().withDayOfMonth(1);home();}
  if(end>0&&System.currentTimeMillis()>=end&&work==null)timeUp();
  sync();handler.postDelayed(this,1000);
 }};
 boolean bookSubject(){return sub.equals(FIN)||sub.equals(COST);}
 void resume(){
  if(Continuation.backToTask(this))return;
  Round a=roundByKey(timerKey);if(a!=null){openRound(a);return;}
  if(bookSubject())openLast();else home();
 }
 String pendingBook;
 String bookKey(String s,boolean obj){return (s.equals(FIN)?"finance":"cost")+(obj?"Q":"P");}
 String bookLabel(String k){return k.equals("financeP")?"패턴 중급회계":k.equals("financeQ")?"객관식 재무회계":k.equals("costP")?"패턴 원가관리회계":"객관식 원가관리회계";}
 File pdf(String k){return file(k+".pdf");}
 final String[] books={"financeP","financeQ","costP","costQ"};
 boolean recentFirst;
 void connect(String k){
  if(has(k))ask("교재 교체","다른 판본은 쪽 연결과 필기 위치가 달라질 수 있어요. 먼저 필기를 백업해 주세요.","파일 선택",()->selectPDF(k));else selectPDF(k);
 }
 final HashMap<String,Bitmap> coverImages=new HashMap<>();
 void showCover(ImageView cover,Bitmap image){
  cover.setImageBitmap(image);cover.setScaleType(ImageView.ScaleType.MATRIX);
  cover.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{
   if(r>l&&b>t){float z=Math.max((r-l)/(float)image.getWidth(),(b-t)/(float)image.getHeight());
    Matrix m=new Matrix();m.setScale(z,z);m.postTranslate((r-l-z*image.getWidth())/2,0);cover.setImageMatrix(m);}
  });
  if(cover.isLaidOut()){int w=cover.getWidth(),h=cover.getHeight();float z=Math.max(w/(float)image.getWidth(),h/(float)image.getHeight());Matrix m=new Matrix();m.setScale(z,z);m.postTranslate((w-z*image.getWidth())/2,0);cover.setImageMatrix(m);}
 }
 void shelf(){if(!flushPages())return;pendingRead=-1;autoStart=false;
  base("books");LinearLayout l=scroll(body);pad(l,compact?0:20,6);
  LinearLayout top=row(l);fill(top,text("내 교재",30,white,true),1);
  outline(top,"＋  PDF 연결",()->menu("연결할 교재",Arrays.stream(books).map(this::bookLabel).toArray(String[]::new),i->connect(books[i])));gap(l,16);
  String last=prefs.getString("last","");int linked=0;
  for(String k:books)if(has(k)){linked++;if(last.isEmpty()||!Arrays.asList(books).contains(last)||!has(last))last=k;}
  final String recent=last;String subject=recent.startsWith("cost")?COST:FIN;
  int number=prefs.getInt(subject+"pat",1);JSONObject pattern=data.pattern(subject,number);
  LinearLayout shelf=add(l,line(V),F,compact?220:228);shelf.setBackground(new Scene(this,"shelf"));pad(shelf,compact?15:34,23);palette(false);
  label(shelf,linked==0?"교재 서재":"최근에 펼친 곳    /    "+(subject.equals(FIN)?"재무회계":"원가관리회계"),17,lav);gap(shelf,12);
  TextView name=label(shelf,linked==0?"공부할 PDF를 연결하세요":"패턴 "+Data.pad(number)+"    "+(pattern==null?"":pattern.optString("title")),25,white);name.setSingleLine();name.setEllipsize(TextUtils.TruncateAt.END);gap(shelf,10);
  label(shelf,linked==0?"기기에 저장한 교재는 오프라인에서도 열 수 있어요.":bookLabel(recent)+"    ·    PDF "+prefs.getInt(recent+"page",1)+"쪽",16,mut);grow(shelf);
  LinearLayout actions=rail(shelf);
  if(linked>0){
   Round match=null;for(Round r:data.range(null,LocalDate.of(2199,12,31)))if(r.key().equals(prefs.getString("lastReview",""))&&!r.done()&&r.sub().equals(subject)&&r.f!=null)match=r;
   final Round resumeReview=match;
   if(match!=null){button(actions,"복습 이어서 풀기  →",lav,()->openRound(resumeReview));gap(actions,10);}
   if(match==null||!recent.endsWith("P"))button(actions,"최근 교재 열기   →",match==null?lav:soft,()->readBook(recent));
   else outline(actions,"강의 필기 보기",()->{if(end>0)ask("강의 필기로 전환할까요?","현재 집중을 종료하고 강의 필기를 열어요.","전환",()->{stop(false);readBook(recent);});else readBook(recent);});
   if(recent.endsWith("Q")&&has(bookKey(subject,false)))button(actions,"강의 필기 보기",soft,()->readBook(bookKey(subject,false)));
  }
  palette(light());gap(l,23);LinearLayout header=row(l);fill(header,text("연결된 교재    "+linked+"권",21,white,true),1);
  button(header,recentFirst?"최근순  ▾":"과목순  ▾",0,()->{recentFirst=!recentFirst;shelf();});gap(l,12);
  ArrayList<String> order=new ArrayList<>(Arrays.asList(books));if(recentFirst)order.sort((u,v)->Long.compare(prefs.getLong(v+"seen",0),prefs.getLong(u+"seen",0)));
  LinearLayout group=null;int i=0,cols=compact?2:4;
  for(String k:order){
   if(i%cols==0){group=row(l);group.setGravity(Gravity.TOP);}else gap(group,compact?12:25);
   LinearLayout slot=column(group,1);boolean ready=has(k);
   FrameLayout frame=add(slot,new FrameLayout(this),F,compact?172:215);frame.setBackground(shape(new int[]{0xff714632,0xff25454a,0xff453d61,0xff394337}[Arrays.asList(books).indexOf(k)],12));frame.setClipToOutline(true);
   TextView prompt=text(ready?bookLabel(k):"＋   PDF 연결",18,Color.WHITE,true);prompt.setGravity(Gravity.CENTER);frame.addView(prompt);
   frame.setOnClickListener(v->{if(ready)readBook(k);else selectPDF(k);});frame.setContentDescription(bookLabel(k));
   if(ready){
    ImageView cover=new ImageView(this);cover.setScaleType(ImageView.ScaleType.CENTER_CROP);cover.setCropToPadding(true);frame.addView(cover);
    int ticket=epoch;Bitmap cached=coverImages.get(k);
    if(cached!=null)showCover(cover,cached);
    else io.execute(()->{if(dead||ticket!=epoch)return;
     try(PdfRenderer renderer=renderer(pdf(k));PdfRenderer.Page first=renderer.openPage(0)){
      Bitmap image=render(first,610);
      runOnUiThread(()->{if(!dead&&ticket==epoch){coverImages.put(k,image);showCover(cover,image);}});
     }catch(Exception|OutOfMemoryError e){runOnUiThread(()->prompt.setText("표지 미리보기 불가"));}});
   }
   gap(slot,11);label(slot,bookLabel(k),18,white).setOnClickListener(v->frame.performClick());
   LinearLayout meta=row(slot);fill(meta,text(ready?"최근 "+prefs.getInt(k+"page",1)+" / "+prefs.getInt(k+"count",0)+"쪽":"연결 대기",14,mut,false),1);
   button(meta,ready?"교체":"연결",0,()->connect(k)).setTextColor(lav);i++;
  }
 }
 void readBook(String k){if(!flushPages())return;if(end>0&&!timerKey.isEmpty()&&k.equals(prefs.getString("returnBook",""))&&Continuation.backToTask(this))return;if(end>0&&(!timerSub.equals(k.startsWith("finance")?FIN:COST)||!timerKey.isEmpty())){ask("진행 중인 집중이 있어요.","기존 집중을 종료하고 교재를 열까요?","종료 후 열기",()->{stop(false);readBook(k);});return;}autoStart=false;sub=k.startsWith("finance")?FIN:COST;kind=end>0?timerType:k.endsWith("Q")?"review":"lecture";review=null;queue=null;idx=0;pat=prefs.getInt(sub+"pat",1);if(pat>100)pat=1;reader(k,prefs.getInt(k+"page",1));}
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
     if(key.startsWith("finance")&&pages==(want==486?591:486)||key.startsWith("cost")&&pages==(want==183?384:183))throw new IOException("다른 교재 같아요. 패턴·객관식 구분을 확인하세요.");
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
       cache.evictAll();coverImages.remove(key);int dest=pendingRead;pendingRead=-1;if(dest>=0&&review!=null&&queue!=null)jump(dest);else readBook(key);
      };
      if(want>0&&pages!=want)new AlertDialog.Builder(this).setTitle("페이지 수 확인").setMessage("선택한 교재 "+pages+"쪽 · 기준 "+want+"쪽\n판본에 따라 자동 연결이 다를 수 있어요.").setPositiveButton("열기",(d,i)->commit.run()).setNegativeButton("취소",(d,i)->temp.delete()).setOnCancelListener(d->temp.delete()).show();else commit.run();
     });
    });
   }catch(Exception|OutOfMemoryError e){temp.delete();fail(w,e instanceof Exception?(Exception)e:new IOException("메모리가 부족해요."));}
  });
 }
 PdfRenderer renderer(File f)throws IOException{ParcelFileDescriptor fd=ParcelFileDescriptor.open(f,ParcelFileDescriptor.MODE_READ_ONLY);try{return new PdfRenderer(fd);}catch(Exception e){fd.close();throw e;}}
 Bitmap render(PdfRenderer.Page p,int width){
  // Fit both dimensions before allocation so tall originals retain their aspect ratio.
  width=Math.min(width,Math.max(1,(int)(2850.0*p.getWidth()/p.getHeight())));
  int h=Math.max(1,(int)Math.round(1.0*width*p.getHeight()/p.getWidth()));Bitmap b=Bitmap.createBitmap(width,h,Bitmap.Config.ARGB_8888);b.eraseColor(Color.WHITE);p.render(b,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);return b;
 }
 android.util.LruCache<String,Bitmap> cache=new android.util.LruCache<String,Bitmap>(3);
 String key;int page,pat=1,idx,requested;Paper paper;List<Q> queue;TextView pageLabel,loadLabel,penLabel,lockLabel;
 boolean objective(){return key.endsWith("Q");}
 void openRound(Round a){if(a.key().equals(timerKey)&&Continuation.backToTask(this))return;if(a.done()){focusBoard(a);return;}if(a.f==null){normalFocus(a);return;}
  List<Q> qs=data.queue(a);if(qs.isEmpty()){ask("자동으로 열 문항이 없어요.","등록된 패턴이나 이전 채점을 확인하세요.","주간 보기",()->{week=a.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));pickKey=a.key();board();});return;}
  if(end>0&&!a.key().equals(timerKey)){ask("다른 집중 진행 중","현재 집중을 종료하고 이 복습으로 바꿀까요?","바꾸기",()->{stop(false);openRound(a);});return;}
  autoStart=end==0;kind="review";sub=a.sub();review=a;queue=qs;int next=0;while(next<qs.size()&&!pending(a,qs.get(next)))next++;jump(next<qs.size()?next:0);
 }
 void jump(int index){if(!flushPages())return;
  if(index<0||index>=queue.size()){batch();return;}
  if(end>0&&!timerKey.equals(review.key())){ask("집중 전환","현재 집중을 끝내고 복습할까요?","전환",()->{stop(false);autoStart=false;jump(index);});return;}
  sub=review.sub();kind="review";Q q=queue.get(index);String dest=bookKey(sub,q.obj());pendingRead=-1;if(!has(dest)){pendingRead=index;missing(dest);return;}
  idx=index;pat=q.n;reader(dest,q.page);
 }
 boolean has(String k){if(pdf(k).exists())return true;if(!k.startsWith("cost"))return false;try(InputStream in=getAssets().open(k.endsWith("P")?"cost17.pdf":"ob18.pdf")){return true;}catch(IOException e){return false;}}
 void missing(String k){ask("교재를 연결해 주세요.",bookLabel(k)+" 파일을 선택하면 저장 진행률을 볼 수 있어요.","교재 선택",()->selectPDF(k));}
 boolean target(){if(page!=requested||review==null)return false;Q q=queue.get(idx);return q.obj()==objective()&&q.n==pat&&q.page==page;}
 boolean fullscreen;
 int readerSize;
 int readerBand(int w){
  return w<680?0:w<920?1:w<980?2:w<1060?3:w<1140?4:w<1200?5:6;
 }
 void reader(String k,int pg){if(!flushPages())return;
  if(!has(k)){missing(k);return;}page=0;key=k;base("reader");readerSize=readerBand(getResources().getConfiguration().screenWidthDp);practice=null;paper=new Paper(this,this::turn);paper.position=()->Continuation.remember(this);paper.locked=prefs.getBoolean("lock",false);paper.zoom=paper.locked?prefs.getFloat("zoom",1):1;paper.permanent=review==null||!targetFor(pg);
  paper.ink=prefs.getInt("inkColor",0xff3978ff);paper.straight=prefs.getBoolean("hiLine",true);
  LinearLayout bar=readerBar=row(body);bar.setBackgroundColor(0xff17191c);pad(bar,compact?4:18,compact?4:9);
  button(bar,"‹  공부방",0,this::home);
  patternLabel=fill(bar,btn(currentTitle(),0,()->{if(review==null&&objective())gotoPage();else patterns();}),1);patternLabel.setGravity(Gravity.CENTER_VERTICAL);patternLabel.setTextSize(compact?14:18);patternLabel.setContentDescription("패턴 선택 · "+currentTitle());
  clock=button(bar,"",0,this::timerActions);clock.setTextColor(kind.equals("lecture")?blue:mint);clock.setTextSize(compact?14:19);
  exitReader=outline(bar,end>0?"종료":review!=null?"복습 목록":objective()?"내 교재":"수강 등록",()->{if(end>0)timerActions();else if(review!=null)board();else if(objective())shelf();else register(sub);});
  padSwitch=gptShortcut=null;
  toolStrip=row(body);toolStrip.setBackgroundColor(0xff222429);
  readerScroll=fill(toolStrip,new HorizontalScrollView(this),1);readerScroll.setFillViewport(true);
  LinearLayout tools=bookTools=line(H);readerScroll.addView(tools);
  tools.setGravity(Gravity.CENTER);pad(tools,6,5);
  penLabel=tool(tools,"보관 펜",0,"펜 선택",this::penMenu);
  high=tool(tools,"",1,"형광펜",()->{if(paper.tool==1){paper.straight=!paper.straight;prefs.edit().putBoolean("hiLine",paper.straight).apply();toast(paper.straight?"직선 형광펜":"자유선 형광펜");}paper.tool=1;});
  eraserView=tool(tools,"",2,"지우개",()->{paper.tool=paper.tool==3?4:3;toast(paper.tool==3?"영역 지우개":"획 지우개");});
  tape=tool(tools,"",3,"마스킹 테이프",()->{paper.tool=2;toast("가린 곳을 손가락으로 누르면 보여요.");});
  separator(tools);
  for(int j=0;j<4;j++){int i=j;swatches[i]=tool(tools,"",12,new String[]{"검정","파랑","빨강","노랑"}[i],()->{
   if(paper.tool==1)paper.highlight=colors[i];else{paper.tool=0;paper.ink=colors[i];prefs.edit().putInt("inkColor",paper.ink).apply();}
  });}
  separator(tools);tool(tools,"",4,"실행 취소",()->paper.undo(false));tool(tools,"",5,"다시 실행",()->paper.undo(true));
  lockLabel=tool(tools,"",6,"배율 고정",()->{paper.locked=!paper.locked;prefs.edit().putBoolean("lock",paper.locked).putFloat("zoom",paper.zoom).apply();toast(paper.locked?"배율 고정 · 두 손가락으로 이동":"배율 고정 해제");});
  separator(tools);wipeTool=tool(tools,"풀이 지우기",8,"풀이 지우기",()->{if(page==requested&&page>0)paper.wipe();});
  TextView full=tool(tools,"",9,"전체화면",()->{fullscreen=!fullscreen;bar.setVisibility(fullscreen?8:0);frame.setSystemUiVisibility(fullscreen?5894:0);});
  fullIcon=full;
  if(review!=null){
   padSwitch=button(tools,"연습장 열기",0,this::togglePad);padSwitch.setContentDescription("연습장 분할 보기");
   gptShortcut=button(tools,"GPT 질문  ↗",0,this::question);gptShortcut.setTextColor(mint);
  }
  moreTool=tool(tools,"",11,"교재 도구",this::readerMenu);
  refreshTools();
  workbench=fill(body,line(H),1);FrameLayout stage=fill(workbench,new FrameLayout(this),1);stage.addView(paper);loadLabel=text("첫 쪽 준비 중…",17,white,true);loadLabel.setGravity(Gravity.CENTER);loadLabel.setBackgroundColor(0xdd171926);stage.addView(loadLabel);
  LinearLayout bottom=rail(body);((HorizontalScrollView)bottom.getParent()).setFillViewport(true);pad(bottom,compact?5:20,8);bottom.setBackgroundColor(0xff17191c);
  LinearLayout left=compact?add(bottom,line(H),W,W):fill(bottom,line(H),1);
  theoryTab=button(left,"이론",0,()->theory(pat));exampleTab=button(left,"예제",0,()->exercise(false));
  objectiveTab=review==null?null:button(left,"객관식",0,()->exercise(true));
  if(review!=null)button(left,"기록",0,()->reviewLog(review));
  if(review==null&&objective()){theoryTab.setVisibility(8);exampleTab.setVisibility(8);add(left,text("객관식",16,lav,true),72,48);}
  button(bottom,"‹",0,()->turn(-1)).setContentDescription("이전 쪽");pageLabel=button(bottom,"쪽",0,this::gotoPage);button(bottom,"›",0,()->turn(1)).setContentDescription("다음 쪽");
  LinearLayout next=compact?add(bottom,line(H),W,W):fill(bottom,line(H),1);next.setGravity(Gravity.RIGHT|Gravity.CENTER_VERTICAL);
  if(review!=null){
   Q q=queue.get(idx);button(next,q.text()+" ▾",soft,this::batch);
   LinearLayout grades=gradeButtons=add(next,line(H),W,W);
   for(String m:new String[]{"○","△","×","—"}){
    TextView mark=button(grades,m,0,()->{
     if(review.done()){toast("완료한 회차입니다.");return;}
     if(page!=requested||page<1){toast("교재를 여는 중이에요.");return;}
     if(!target()){toast("문제로 복귀한 뒤 채점해 주세요.");return;}
     if(score(q,m))refreshGrade();
    });
    mark.setTextSize(20);mark.setMinWidth(dp(48));pad(mark,8,4);
    mark.setContentDescription(m.equals("○")?"정답":m.equals("△")?"일부 확인":m.equals("×")?"오답":"미채점");
   }
   nextQuestion=button(next,nextLabel(),lav,()->{
    if(page!=requested||page<1){toast("교재를 여는 중이에요.");return;}
    if(target()){jump(idx+1);return;}
    if(q.obj()==objective()&&q.page!=page)load(q.page);else jump(idx);
   });
  }else if(objective()){
   button(next,"GPT 질문  ↗",lav,this::question);
  }else{patternPicker=button(next,"패턴 "+Data.pad(pat)+"  ▾",0,this::patterns);button(next,"다음 패턴",blue,()->theory(pat+1));}
  bar.setVisibility(fullscreen?8:0);if(fullscreen)frame.setSystemUiVisibility(5894);
  if(review!=null&&getResources().getConfiguration().screenWidthDp>=680&&prefs.getBoolean("usePad",false))togglePad();
  sync();load(pg);
 }
 PracticePad practice;
 LinearLayout workbench,readerBar,toolStrip,bookTools;
 HorizontalScrollView readerScroll;
 TextView padSwitch,wipeTool,gptShortcut,moreTool;
 void readerMenu(){
  File old=file("ink-pad-"+key+"-"+page);
  boolean previous=review!=null&&old.length()>4;
  String[] labels=review==null?new String[]{"GPT 질문","이 쪽 풀이 복구","수강 등록"}:
    previous?new String[]{"GPT 질문","이 쪽 풀이 복구","복습 기록","이전 버전의 "+page+"쪽 연습장 보기"}:
    new String[]{"GPT 질문","이 쪽 풀이 복구","복습 기록"};
  menu("교재 도구",labels,i->{
   if(i==0)question();else if(i==1)paper.recover();else if(i==3)oldPad(old);
   else if(review==null)register(sub);else reviewLog(review);
  });
 }
 void oldPad(File old){
  // Legacy page-level ink is read-only. Do not assign it to an arbitrary question.
  LinearLayout view=panel(),header=row(view);
  fill(header,text(page+"쪽 연습장   ·   읽기 전용",18,white,true),1);
  Paper preview=add(view,new Paper(this,d->{}),F,Math.max(220,getResources().getConfiguration().screenHeightDp-210));
  Bitmap bg=Bitmap.createBitmap(800,1280,Bitmap.Config.RGB_565);bg.eraseColor(0xfffcfaf6);
  preview.bind(bg,old);preview.file=null;
  preview.setOnTouchListener((v,e)->{v.getParent().requestDisallowInterceptTouchEvent(true);return false;});
  popup(view,720,d->button(header,"닫기",0,d::dismiss));
 }
 void fitPadTools(boolean open){
  padSwitch.setVisibility(open?View.GONE:View.VISIBLE);
  if(open){
   bookTools.removeView(gptShortcut);bookTools.removeView(moreTool);
   readerBar.addView(gptShortcut,readerBar.indexOfChild(clock),lp(W,W,0));
   readerBar.addView(moreTool,lp(W,W,0));
  }else{
   readerBar.removeView(gptShortcut);readerBar.removeView(moreTool);
   add(bookTools,gptShortcut,W,W);add(bookTools,moreTool,W,W);
  }
  gptShortcut.setVisibility(open&&compact?View.GONE:View.VISIBLE);
  wipeTool.setText(open?"":"풀이 지우기");symbol(wipeTool,8,white);
  for(int j=0;j<bookTools.getChildCount();j++){
   View b=bookTools.getChildAt(j);
   if(b instanceof Space)b.getLayoutParams().width=dp(open?3:10);
   else if(b instanceof TextView){
    TextView t=(TextView)b;
    if(t==gptShortcut||t==padSwitch)continue;
    if(open){pad(t,t==penLabel?7:4,4);t.setMinWidth(dp(48));}
    else{pad(t,Arrays.asList(swatches).contains(t)?7:12,4);t.setMinWidth(dp(48));}
   }
  }
  readerScroll.scrollTo(0,0);
 }

 void togglePad(){
  if(review==null||!screen.equals("reader")||!flushPages())return;
  boolean open=practice==null;
  if(open){
   if(getResources().getConfiguration().screenWidthDp<680){toast("가로 화면을 넓히면 연습장을 나란히 펼칠 수 있어요.");return;}
   practice=new PracticePad(this,workbench);
  }else{workbench.removeView(practice.pane);toolStrip.removeView(practice.toolbar);practice=null;}
  fitPadTools(open);
  prefs.edit().putBoolean("usePad",open).apply();
 }
 TextView nextQuestion,high,eraserView,tape,fullIcon,theoryTab,exampleTab,objectiveTab,patternPicker;
 TextView[] swatches=new TextView[4];int[] colors={0xff111319,0xff3978ff,0xffed5357,0xffffc044};
 TextView outline(LinearLayout row,String name,Runnable run){TextView t=button(row,name,0,run);GradientDrawable g=shape(0x22131619,10);g.setStroke(dp(1),0x607d8a94);t.setBackground(g);return t;}
 String currentTitle(){
  JSONObject p=data.pattern(sub,pat);
  if(objective()&&review==null)return bookLabel(key);
  return bookLabel(key)+"    /    "+Data.pad(pat)+"    "+(p==null?"":p.optString("title"))+(review!=null?"     ·     Day "+review.day():"");
 }
 void separator(LinearLayout parent){gap(parent,10);add(parent,new View(this),1,23).setBackgroundColor(0xff50535b);gap(parent,10);}
 void symbol(TextView t,int id,int color){t.setCompoundDrawables(new Nib(id,color,dp(id>=12?34:23)),null,null,null);t.setCompoundDrawablePadding(t.length()>0?dp(7):0);}
 TextView tool(LinearLayout tools,String name,int id,String desc,Runnable r){
  TextView t=button(tools,name,0,()->{r.run();refreshTools();});t.setContentDescription(desc);pad(t,name.isEmpty()?id>=12?7:12:12,4);t.setMinWidth(dp(48));t.setTooltipText(desc);symbol(t,id,white);return t;
 }
 void refreshTools(){
  int active=paper.tool==0?0:paper.tool==1?1:paper.tool==2?3:2;
  TextView[] v={penLabel,high,eraserView,tape};
  for(int j=0;j<4;j++){v[j].setSelected(j==active);v[j].setBackground(shape(j==active?0xff304462:0,9));symbol(v[j],j,j==active?blue:white);}
  penLabel.setText(paper.permanent?"보관 펜":"풀이 펜");penLabel.setContentDescription(penLabel.getText());
  for(int j=0;j<4;j++)symbol(swatches[j],colors[j]==(paper.tool==1?paper.highlight:paper.ink)?13:12,colors[j]);
  symbol(lockLabel,paper.locked?6:7,paper.locked?sun:white);lockLabel.setBackground(shape(paper.locked?0xff473c31:0,9));lockLabel.setContentDescription(paper.locked?"배율 고정 해제":"배율 고정");
  symbol(fullIcon,fullscreen?10:9,white);fullIcon.setContentDescription(fullscreen?"기본 화면":"전체화면");
 }
 void showTabs(){
  JSONObject p=data.pattern(sub,pat);boolean theory=!objective()&&p!=null&&(p.optJSONArray("pages")==null||p.optJSONArray("pages").length()<2||page<p.optJSONArray("pages").optInt(1));
  if(review!=null&&target())theory=false;
  if(review==null&&patternPicker!=null)patternPicker.setText("패턴 "+Data.pad(pat)+"  ▾");
  for(TextView t:new TextView[]{theoryTab,exampleTab,objectiveTab})if(t!=null){boolean on=t==(objective()?objectiveTab:theory?theoryTab:exampleTab);t.setBackground(shape(on?blue:0,9));t.setTextColor(on?bg:white);}
 }
 boolean targetFor(int pg){return review!=null&&queue.get(idx).obj()==objective()&&queue.get(idx).page==pg;}
 void penMenu(){
  if(paper.tool!=0){paper.tool=0;toast(paper.permanent?"보관 펜":"풀이 펜");return;}
  menu("펜",new String[]{"보관 펜","풀이 펜"},i->{paper.permanent=i==0;refreshTools();});
 }
 void patterns(){int n=(sub.equals(FIN)?70:35);String[] opts=new String[n];for(int i=1;i<=n;i++)opts[i-1]=Data.pad(i)+"   "+data.pattern(sub,i).optString("title");menu("패턴 선택",opts,i->theory(i+1));}
 void theory(int n){if(!flushPages())return;if(n>100){toast("별도 논점은 객관식 교재에서 확인하세요.");return;}JSONObject c=data.pattern(sub,n);if(c==null){toast("마지막 패턴입니다.");return;}pat=n;reader(bookKey(sub,false),c.optJSONArray("pages").optInt(0));}
 void exercise(boolean o){
  if(pat>100&&!o){toast("별도 논점은 객관식만 있어요.");return;}if(review==null){
   JSONArray pages=data.pattern(sub,pat).optJSONArray("pages");if(pages.length()<2){toast("이 패턴에 연결된 예제가 없어요.");return;}
   reader(bookKey(sub,false),pages.optInt(1));return;}
  int fallback=-1;
  for(int i=0;i<queue.size();i++)if(queue.get(i).n==pat&&queue.get(i).obj()==o){if(fallback<0)fallback=i;if(pending(review,queue.get(i))){jump(i);return;}}
  if(fallback>=0){jump(fallback);return;}toast("이 회차의 대상 문항이 없어요.");
 }
 String nextLabel(){
  if(idx+1>=queue.size())return "모아 채점";
  Q now=queue.get(idx),next=queue.get(idx+1);
  if(now.n!=next.n)return "다음 패턴";
  if(!now.obj()&&next.obj())return "객관식으로";
  return "다음 문항";
 }
 LinearLayout gradeButtons;
 void refreshGrade(){
  if(gradeButtons==null||review==null)return;
  String mark=data.grade(review,queue.get(idx),review.day());
  for(int j=0;j<gradeButtons.getChildCount();j++){
   TextView b=(TextView)gradeButtons.getChildAt(j);boolean on=mark.contentEquals(b.getText());
   b.setBackground(shape(on?lav:0,9));b.setSelected(on);b.setTextColor(on?bg:white);
   boolean available=target()&&!review.done();b.setAlpha(available?1f:.42f);b.setEnabled(available);
  }
 }
 boolean score(Q q,String m){
  try{
   if(review.done()){toast("완료된 회차예요.");return false;}
   String previous=data.grade(review,q,review.day());data.mark(review,q,m);
   if(save())return true;
   data.mark(review,q,previous);
  }catch(Exception e){toast("결과 저장 실패");}
  return false;
 }
 void batch(){
  Round a=review;List<Q> tasks=queue;boolean fromBoard=screen.equals("week");
  LinearLayout wrap=panel(),head=row(wrap);
  AlertDialog dialog=new AlertDialog.Builder(this).setView(wrap).create();
  fill(head,text(a.title()+"    ·    Day "+a.day(),21,white,true),1);
  button(head,"×",0,dialog::dismiss).setContentDescription("닫기");
  TextView status=label(wrap,"",16,mut);
  Runnable count=()->{int n=0;for(Q q:tasks)if(!pending(a,q))n++;status.setText(n+" / "+tasks.size()+" 문항 기록    ·    "+(a.done()?"완료한 회차":"채점하면 바로 저장돼요"));};count.run();
  gap(wrap,12);ScrollView sv=new ScrollView(this);LinearLayout c=line(V);sv.addView(c);fill(wrap,sv,1);
  int last=-1;boolean[] leaving={false};
  for(Q q:tasks){
   if(last!=q.n){gap(c,10);TextView name=label(c,patternTitle(a,q),17,lav);pad(name,12,12);name.setBackground(shape(soft,8));last=q.n;}
   int n=tasks.indexOf(q);LinearLayout r=add(c,line(H),F,56);TextView open=fill(r,btn(q.text()+" 열기",0,()->{leaving[0]=true;dialog.dismiss();if(fromBoard)openAt(a,tasks,n);else jump(n);}),1);open.setGravity(Gravity.CENTER_VERTICAL);
   for(String m:new String[]{"○","△","×","—"}){
    TextView b=add(r,btn(m,data.grade(a,q,a.day()).equals(m)?lav:0,()->{
     if(a.done()||!score(q,m))return;count.run();if(!fromBoard)refreshGrade();
     for(int j=1;j<5;j++){TextView t=(TextView)r.getChildAt(j);boolean on=data.grade(a,q,a.day()).contentEquals(t.getText());t.setBackground(shape(on?lav:0,12));t.setTextColor(on?bg:white);}
    }),compact?48:78,48);b.setTextSize(20);pad(b,0,0);b.setContentDescription(q.text()+" "+m);
   }
   add(c,new View(this),F,1).setBackgroundColor(soft);
  }
  gap(wrap,12);LinearLayout foot=row(wrap);button(foot,"닫기",soft,dialog::dismiss);grow(foot);
  if(!a.done())button(foot,"복습 완료",lav,()->{dialog.dismiss();finishReview(a);});
  dialog.setOnDismissListener(d->{if(fromBoard&&!leaving[0]&&screen.equals("week")&&!dead){pickKey=a.key();board();}});
  dialog.show();Window win=dialog.getWindow();win.setBackgroundDrawable(shape(card,20));win.setLayout(Math.min(dp(670),getResources().getDisplayMetrics().widthPixels-dp(24)),Math.max(dp(220),Math.min(dp(765),frame.getHeight()-dp(46))));
 }
 void gotoPage(){
  int count=prefs.getInt(key+"count",0);
  LinearLayout box=panel();label(box,"쪽 이동",22,white);gap(box,12);
  EditText e=entry(box,count>0?"PDF 쪽 번호  ·  1–"+count:"PDF 쪽 번호","");
  e.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);e.setTextSize(23);e.setMinHeight(dp(52));
  e.setHint(page>0?String.valueOf(page):"1");e.setHintTextColor(mut);
  gap(box,14);AlertDialog dlg=popup(box,430);
  Runnable move=()->{
   int target=0;try{target=Integer.parseInt(val(e));}catch(Exception ignored){}
   if(target<1||count>0&&target>count){e.setError(count>0?"1–"+count+" 사이의 쪽수를 입력하세요.":"쪽수를 입력하세요.");return;}
   dlg.dismiss();load(target);
  };
  confirmButtons(box,"취소","이동",dlg::dismiss,move);
  e.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_GO);
  e.setOnEditorActionListener((v,i,event)->{if(i!=android.view.inputmethod.EditorInfo.IME_ACTION_GO)return false;move.run();return true;});
 }
 void turn(int delta){
  int n=requested+delta,count=prefs.getInt(key+"count",0);
  if(n<1||count>0&&n>count){toast(n<1?"첫 쪽이에요.":"마지막 쪽이에요.");return;}
  load(n);
 }
 volatile int generation;volatile int pages;
 void bindPage(String k,int pg,int count,Bitmap result){
       if(!flushPages()){requested=page;loadLabel.setVisibility(8);pageLabel.setText(page+" / "+count);return;}
       page=pg;pages=count;
       if(!objective())for(int j=1;j<=(sub.equals(FIN)?70:35);j++)if(data.pattern(sub,j).optJSONArray("pages").optInt(0)<=pg)pat=j;
       if(review!=null&&targetFor(pg))pat=queue.get(idx).n;
       else if(review!=null&&objective())for(Q item:queue)if(item.obj()&&item.page==pg){pat=item.n;break;}
       paper.bind(result,file("ink-"+k+"-"+pg));if(review!=null){paper.permanent=!targetFor(pg);penLabel.setText(paper.permanent?"보관 펜":"풀이 펜");}loadLabel.setVisibility(8);pageLabel.setText(pg+" / "+count);
       if(restoringPage==pg){
        paper.zoom=prefs.getFloat("openZoom",1f);
        paper.relativeX=prefs.getFloat("openX",0);paper.relativeY=prefs.getFloat("openY",0);
        if(!prefs.getBoolean("pageUnits",false)){
         float w=getResources().getConfiguration().screenWidthDp;
         float factor=w/Math.min(865f,w);paper.relativeX*=factor;paper.relativeY*=factor;
        }
        paper.restoreOffset();restoringPage=0;
       }
       Continuation.remember(this);
       prefs.edit().putString("last",k).putLong(k+"seen",System.currentTimeMillis()).putString("lastReview",review==null?"":review.key()).putInt(k+"page",pg).putInt(sub+"pat",pat).apply();
       if(autoStart&&review!=null&&!review.done()&&end==0&&target())startFocus(review.key());autoStart=false;patternLabel.setText(currentTitle());patternLabel.setContentDescription("패턴 선택 · "+currentTitle());
       if(review!=null){nextQuestion.setText(!target()?"문제로 복귀":nextLabel());refreshGrade();}
       showTabs();refreshTools();
       // A window resize can also happen while a page is opening.
       if(readerSize!=readerBand(getResources().getConfiguration().screenWidthDp)){
        restoringPage=pg;reader(k,pg);
       }
 }
 void load(int pg){
  int limit=prefs.getInt(key+"count",0);
  if(pg<1||limit>0&&pg>limit){
   String notice=limit>0?"1–"+limit+"쪽 안에서 선택해 주세요.":"1쪽부터 열 수 있어요.";
   if(page<=0){requested=0;loadLabel.setText("연결한 교재에서 "+pg+"쪽을 찾을 수 없어요.\n"+notice);pageLabel.setText("쪽 선택");autoStart=false;}
   toast(notice);return;
  }
  if(pg==page&&page==requested&&paper.image!=null)return;loadLabel.setClickable(true);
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
   }catch(Exception|OutOfMemoryError ex){if(cached)return;runOnUiThread(()->{if(page==pg&&paper.image!=null)return;if(ticket!=generation||screenId!=epoch||dead)return;requested=page;loadLabel.setVisibility(paper.image==null?0:8);loadLabel.setText("이 쪽을 열지 못했어요. 하단에서 쪽을 선택하세요.");pageLabel.setText(page+"쪽");toast("PDF 열기 실패 · "+ex.getMessage());});}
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
  JSONObject cfg=cfg();String[] keys={"enabled","wake","sleep","study"};
  LinearLayout box=panel();for(String key:keys){
   CheckBox c=add(box,new CheckBox(this),F,44);c.setTextColor(white);c.setTypeface(faceFont);c.setText(key.equals("enabled")?"회복지원 자동 감지":Continuity.name(key));c.setChecked(cfg.optBoolean(key,true));c.setOnCheckedChangeListener((v,on)->set(cfg,key,on));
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
 void events(LinearLayout l){
  label(l,"최근 회복 기록",20,white);
  JSONObject support=data.root.optJSONObject("recoverySupport");if(support==null)return;
  List<JSONObject> events=list(support.optJSONArray("events"));Collections.reverse(events);gap(l,8);
  for(JSONObject event:events){
   List<JSONObject> items=list(event.optJSONArray("items"));
   StringBuilder titles=new StringBuilder();for(JSONObject item:items)titles.append("   "+Continuity.name(item.optString("rule")));
   String rule=items.isEmpty()?"manual":items.get(0).optString("rule");
   String tip=rule.equals("study")?"같은 과목을 오래 복습했어요. 지금 문항을 표시하고 다음 과목을 확인해요.":rule.equals("wake")?"지금 할 한 가지를 정하고 남은 시간부터 시작해요.":rule.equals("sleep")?"이번에는 짧은 복습 한 건부터 골라요.":rule.equals("meal")?"다음 식사는 평소 식단으로 돌아가고, 지금은 교재를 펼쳐요.":"마지막으로 풀던 문항부터 다시 시작해요.";
   TextView eventLine=button(l,event.optString("date")+"   "+event.optString("localTime")+(items.isEmpty()?event.optString("manualEntries").contains("delay")?"   시작이 어려울 때":event.optString("manualEntries").contains("unexpected")?"   흐름이 끊겼을 때":"   직접 시작":titles.toString())+(event.optBoolean("opened")?"  ✓":""),0,()->{set(event,"opened",true);new Continuity(data).timeline(today());save();ask("회복지원",tip,"공부 이어가기",()->{if(end>0)resume();else home();});});eventLine.setGravity(Gravity.CENTER_VERTICAL);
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
   int during=0;
   for(JSONObject move:list(plan.optJSONArray("reviewMoves")))if(move.optString("from").compareTo(b.toString())<=0)during++;
   String preview=count==0?"옮길 미완료 복습이 없어요.":
     "휴가 기간 "+during+"건과 그 이후 "+(count-during)+"건, 총 "+count+"건을 "+plan.optInt("days")+"일씩 미뤄요.\n다른 휴가와 겹치면 다음 가능한 날로 옮겨요.";
   ask(ds(a)+(a.equals(b)?"":" ~ "+ds(b))+"   ·   "+plan.optString("reason"),preview,"등록",()->{
    try{JSONObject check=engine.plan(a,b,kind,LocalDateTime.now());engine.apply(check,false);save();recreate();}catch(Exception e){toast(e.getMessage());}
   });
  }catch(Exception e){toast(e.getMessage());}
 }
 JSONArray array(String field){try{return new JSONArray(data.root.isNull(field)?"[]":data.root.getString(field));}catch(Exception e){throw new IllegalArgumentException("목록을 읽을 수 없어요.");}}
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
  if(mode<1||mode>3)return;
  String field=mode==1?"ddays":mode==2?"subjects":"diary";
  String nameOfList=mode==1?"시험 D-day":mode==2?"과목":"이전 일기";
  try{
   JSONArray entries=array(field);String day=today().toString();
   LinearLayout box=panel();ScrollView sc=new ScrollView(this);sc.addView(box);AlertDialog dlg=new AlertDialog.Builder(this).setView(sc).setTitle(nameOfList).setNegativeButton("닫기",null).create();
   EditText title=entry(box,nameOfList+" 입력","");Runnable commit=()->{set(data.root,field,entries.toString());if(mode==2)set(data.root,"subjectOrder",entries);save();dlg.dismiss();manage(mode);};
   button(box,"＋ 추가",lav,()->{String value=val(title);if(value.isEmpty())return;
    if(mode==1){pickDate(today(),"목표 날짜",d->{entries.put(obj("id",uid(),"label",value,"targetDate",d.toString()));commit.run();});return;}
    if(mode==2){for(int i=0;i<entries.length();i++)if(entries.optString(i).equals(value)){toast("등록된 과목이에요.");return;}entries.put(value);new Records(data).addSubject(value);}
    if(mode==3)entries.put(obj("id",uid(),"dateStr",day,"timestamp",System.currentTimeMillis(),"content",value,"feedback",""));commit.run();
   });
   JSONArray visible=entries;
   for(int j=0;j<visible.length();j++){
    int index=mode==3?visible.length()-1-j:j;JSONObject item=visible.optJSONObject(index);
    String s=visible.optString(index);
    if(mode==1&&item!=null){long n=LocalDate.parse(item.optString("targetDate")).toEpochDay()-today().toEpochDay();s=item.optString("label")+"   "+(n==0?"D-DAY":n>0?"D-"+n:"D+"+(-n))+"   "+item.optString("targetDate");}
    if(mode==3&&item!=null){label(box,item.optString("dateStr")+"   "+item.optString("content"),16,white);gap(box,14);continue;}
    if(mode==2){String subject=s;button(box,subject+"    편집",0,()->adjustSubject(entries,index,commit)).setTextColor(tint(subject,white));continue;}String name=s;button(box,name+"    삭제",0,()->ask("목록에서 뺄까요?",name+"의 과거 학습 기록은 남아요.","빼기",()->{entries.remove(index);commit.run();}));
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
  LinearLayout form=panel(),head=row(form);
  TextView title=fill(head,text(ds(date)+" 일기",22,white,true),1);journalIcon(title,14,lav);gap(form,16);
  String saved=log.optString("diary",log.optString("note",""));
  String draftKey="draft-"+date;
  String unfinished=date.equals(today())?"":prefs.getString(draftKey,"").trim();
  if(!unfinished.isEmpty()){label(form,"이날 쓰던 초안을 마지막 줄에 불러왔어요.",16,lav);gap(form,10);}
  String starting=saved+(unfinished.isEmpty()?"":(saved.isEmpty()?"":"\n")+unfinished);
  EditText note=add(form,new EditText(this),F,W);
  note.setSingleLine(false);note.setMinLines(4);note.setTextSize(18);note.setTextColor(white);note.setTypeface(faceFont);
  note.setGravity(Gravity.TOP|Gravity.START);note.setHint("기억하고 싶은 일을 남겨 보세요.");note.setHintTextColor(mut);
  note.setBackground(shape(light()?0xfff0f5f6:0xff232c33,10));pad(note,16,13);note.setLineSpacing(dp(4),1);
  note.setText(starting);note.setContentDescription("일기 내용");gap(form,8);
  String[] levels={"high","mid","low",""};String[] names={"상","중","하","기록 안 함"};int[] which={Arrays.asList(levels).indexOf(log.optString("satisfaction",""))};if(which[0]<0)which[0]=3;
  TextView sat=button(form,"만족도 · "+names[which[0]],0,()->{});sat.setGravity(Gravity.CENTER_VERTICAL);sat.setTextColor(lav);sat.setOnClickListener(v->menu("만족도",names,i->{which[0]=i;sat.setText("만족도 · "+names[i]);}));
  gap(form,12);AlertDialog dlg=popup(form,610);
  confirmButtons(form,"닫기","일기 저장",dlg::dismiss,()->{
   JSONObject o=child(data.logs,key);set(o,"note",val(note));set(o,"diary",val(note));set(o,"satisfaction",which[0]==3?null:levels[which[0]]);set(o,"updatedAt",System.currentTimeMillis());
   if(!save())return;
   if(!unfinished.isEmpty())prefs.edit().remove(draftKey).apply();
   dlg.dismiss();toast("일기를 저장했어요.");
  });
 }
 void multiMove(List<Round> late){
  String[] names=new String[late.size()];boolean[] flags=new boolean[names.length];
  for(int i=0;i<names.length;i++){Round a=late.get(i);names[i]=ds(a.date())+"  "+a.title()+" · Day "+a.day();}
  AlertDialog dlg=new AlertDialog.Builder(this).setTitle("이동할 복습 선택").setMultiChoiceItems(names,flags,(d,i,on)->flags[i]=on).setNegativeButton("취소",null).setNeutralButton("전체 선택",null).setPositiveButton("날짜 선택",null).show();
  dlg.getButton(-3).setOnClickListener(v->{Arrays.fill(flags,true);for(int i=0;i<flags.length;i++)dlg.getListView().setItemChecked(i,true);});
  dlg.getButton(-1).setOnClickListener(v->{ArrayList<Round> chosen=new ArrayList<>();for(int i=0;i<flags.length;i++)if(flags[i])chosen.add(late.get(i));if(chosen.isEmpty()){toast("옮길 복습을 선택하세요.");return;}
   pickDate(today(),"새 복습일",date->{for(Round a:chosen)if(date.toString().compareTo(a.l.optString("dateAdded"))<0){toast("수강일 이후로 선택하세요.");return;}if(data.holiday(date)){toast("휴가일이에요.");return;}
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
 void dataTools(){
  menu("PC와 이전 앱",new String[]{"학습 기록 JSON 저장","PC와 파일 주고받기","이전 필기 가져오기 · InkLab 22판"},i->{
   if(i==0)export(3);else if(i==1)pc();else ask("예전 필기를 가져올까요?","같은 판본을 연결한 뒤 InkLab 22판 파일을 선택하세요. 필기가 없는 쪽에만 추가해요.","파일 선택",()->openFile(6,"*/*"));
  });
 }
 void settings(){if(!flushPages())return;
  base("setup");
  LinearLayout outer=scroll(body);pad(outer,compact?0:26,8);
  LinearLayout head=row(outer);fill(head,text("설정",29,white,true),1);
  button(head,"Human OS  1.8.2    업데이트 확인",0,updates::check).setTextColor(lav);
  gap(outer,18);LinearLayout pair=add(outer,line(compact?V:H),F,W);pair.setGravity(Gravity.TOP);
  LinearLayout l=compact?add(pair,line(V),F,W):column(pair,1.08f);
  LinearLayout backup=add(l,panel(),F,W);
  label(backup,"백업과 복원",21,white);gap(backup,10);
  label(backup,"학습 기록과 일기, 교재 필기와 연습장을 한 파일에 저장해요.",16,mut);
  gap(backup,5);label(backup,"교재 PDF는 제외돼요. 복원할 때 필요한 항목만 고를 수 있어요.",15,mut);
  gap(backup,18);LinearLayout controls=row(backup);
  button(controls,"전체 백업",lav,()->export(5));gap(controls,12);
  button(controls,"파일에서 복원",soft,()->{if(end>0){toast("집중 종료 후 복원하세요.");return;}openFile(4,"*/*");});
  String last=prefs.getString("lastFullBackup","");
  if(!last.isEmpty()){gap(backup,12);label(backup,"최근 전체 백업   "+last,14,mut);}
  gap(l,16);LinearLayout local=add(l,panel(),F,W);
  boolean on=prefs.getBoolean("autoEnabled",true);File[] copies=Continuation.history(getFilesDir());
  LinearLayout top=row(local);fill(top,text("기기 내 자동 백업",20,white,true),1);
  Switch auto=add(top,new Switch(this),W,W);auto.setMinHeight(dp(48));auto.setContentDescription("기기 내 자동 백업");
  auto.setChecked(on);auto.setTextColor(on?lav:mut);auto.setText(on?"켜짐  ":"꺼짐  ");
  auto.setOnCheckedChangeListener((v,enabled)->{
   prefs.edit().putBoolean("autoEnabled",enabled).apply();
   if(enabled)Continuation.schedule(this);settings();
  });
  gap(local,6);
  label(local,"최근 3일분을 보관해요. 앱을 삭제하면 기기 내 사본도 지워져요.",15,mut);
  if(prefs.getBoolean("autoFailed",false))label(local,"자동 백업 실패 · 저장 공간을 확인하고 전체 백업을 해주세요.",16,sun);
  if(copies.length>0){
   gap(local,12);String[] options=new String[copies.length];
   for(int i=0;i<options.length;i++)options[i]=new java.text.SimpleDateFormat("yyyy.MM.dd   HH:mm",Locale.KOREA).format(new Date(copies[i].lastModified()));
   button(row(local),"복원 지점 보기    ·    "+options[0],soft,()->{
    if(end>0){toast("집중 종료 후 복원하세요.");return;}
    menu("자동 백업에서 복원",options,i->readArchive(Uri.fromFile(copies[i])));
   });
  }
   if(file("study.previous").exists()){setting(local,"직전 학습 기록 복구","필기는 그대로 유지해요.",()->{if(end>0){toast("먼저 집중을 종료하세요.");return;}ask("이전 기록으로 돌아갈까요?","현재 기록과 직전 기록을 교환해요. 필기는 그대로 남아요.","교환",()->{try{Data back=new Data(local("study.previous"),map,guide,obj());write(file("study.previous"),data.pack());write(file("study"),back.pack());data=back;review=null;pickKey="";thisWeek();home();}catch(Exception e){toast("이전 기록을 불러오지 못했어요.");}});});}
  gap(pair,compact?16:24);
  LinearLayout right=compact?add(pair,line(V),F,W):column(pair,1);
  LinearLayout group=add(right,panel(),F,W);label(group,"학습 설정",21,white);gap(group,10);
  setting(group,"과목 관리","",()->manage(2));
  setting(group,"시험 D-day","",()->manage(1));
  setting(group,"휴가 관리","",this::holidays);
  setting(group,"회복지원 기준","",this::rules);
    setting(group,"집중 종료 알림","",()->{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},36);else startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE",getPackageName()));});
  gap(right,16);LinearLayout options=add(right,panel(),F,W);label(options,"기록 관리",21,white);gap(options,10);
  setting(options,"날짜별 학습 기록","",()->pickDate(today(),"학습 기록",this::showDay));
  setting(options,"이전 일기","",()->manage(3));
  setting(options,"PC와 이전 앱","",this::dataTools);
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
   if(ink){gap(confirm,8);label(confirm,"같은 쪽의 교재 필기와 같은 복습 문항의 연습장을 덮어써요. 백업에 없는 필기는 유지돼요. 같은 판본인지 확인하세요.",16,mut);}
   if(!study)label(confirm,"현재 학습 기록과 채점은 유지돼요.",16,lav);
   if(!ink)label(confirm,"기존 손글씨는 유지돼요.",16,lav);
   gap(confirm,18);
   popup(confirm,510,ask->{ask.setOnCancelListener(x->b.clear());
    confirmButtons(confirm,"다시 선택","복원",()->{ask.dismiss();restoreOptions(b);},()->{
    ask.dismiss();if(end>0){b.clear();toast("집중 종료 후 복원하세요.");return;}
    try{b.apply(mode);review=chosen=null;pickKey="";thisWeek();home();toast("복원했어요.");}
    catch(Exception e){toast("복원에 실패했어요. 기존 기록을 확인하세요.");}
   });});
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
 protected void onResume(){super.onResume();resumed=visible=true;handler.removeCallbacks(tick);if(data!=null)handler.post(tick);}
 protected void onPause(){
  resumed=visible=false;stopWaves();handler.removeCallbacks(tick);Continuation.remember(this);
  flushPages();
  if(!isChangingConfigurations())Continuation.schedule(this);
  super.onPause();
 }
 public void onConfigurationChanged(Configuration c){super.onConfigurationChanged(c);if(work!=null||data==null)return;
  if(screen.equals("reader")){
   if(!flushPages())return;
   if(page>0&&page==requested&&readerSize!=readerBand(c.screenWidthDp)){
    Continuation.remember(this);restoringPage=page;reader(key,page);
   }else if(paper!=null)paper.invalidate();
   return;
  }
  redrawPage();
 }
 void redrawPage(){switch(screen){case "week":board();break;case "books":shelf();break;case "setup":settings();break;case "report":report();break;case "rest":recovery();break;default:home();}
 }
 public void onBackPressed(){if(screen.equals("home")&&leavePanel!=null&&end==0){closeLeavePanel();return;}if(screen.equals("home"))moveTaskToBack(true);else if(screen.equals("reader")&&review!=null){pickKey=review.key();week=review.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));board();}else home();}
 void trimImages(){
  cache.evictAll();coverImages.clear();Scene.pool.evictAll();
 }
 public void onTrimMemory(int level){
  super.onTrimMemory(level);
  if(level>=TRIM_MEMORY_RUNNING_LOW)trimImages();
 }
 public void onLowMemory(){super.onLowMemory();trimImages();}
 protected void onDestroy(){dead=true;stopWaves();if(work!=null)work.cancelled=true;handler.removeCallbacksAndMessages(null);io.shutdownNow();super.onDestroy();}
 void question(){
  if(paper.image==null||page!=requested){toast("교재를 연 뒤 다시 눌러주세요.");return;}
  Bitmap original=paper.image;int pg=page;String k=key;
  float ratio=original.getWidth()/(float)Math.max(1,paper.widthBase()*paper.zoom);
  int x=Math.max(0,Math.round(-paper.left*ratio)),y0=Math.max(0,Math.round(-paper.top*ratio));
  int w=Math.min(original.getWidth()-x,Math.round(paper.getWidth()*ratio)),height=Math.min(original.getHeight()-y0,Math.round(paper.getHeight()*ratio));
  LinearLayout form=panel();EditText message=add(form,new EditText(this),F,W);message.setText("이 문제에서 어떤 조건을 보고 풀이 방법을 결정하는지, 해설의 생략된 계산까지 쉽게 설명해 줘.");
  EditText answer=add(form,new EditText(this),F,W);answer.setHint("같은 PDF의 해설 쪽 번호 (선택)");answer.setInputType(InputType.TYPE_CLASS_NUMBER);
  CheckBox clip=add(form,new CheckBox(this),F,W);clip.setText("현재 "+pg+"쪽은 화면에 보이는 부분만");clip.setChecked(true);
  label(form,"해설 쪽은 전체를 넣고 필기는 제외해요. 전송은 ChatGPT에서 직접 눌러주세요.",15,mut);
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("GPT 질문").setView(form).setNegativeButton("취소",null).setPositiveButton("ChatGPT로 열기",null).create();dialog.show();
  dialog.getButton(-1).setOnClickListener(v->{
   String str=answer.getText().toString().trim();int num;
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

package kr.humanos.study.orbit36;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.*;
import android.graphics.*;
import android.view.*;
import java.io.*;
import java.time.*;
@RunWith(RobolectricTestRunner.class)
@Config(sdk=34,manifest=Config.NONE,qualifiers="w1400dp-h876dp-land-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class TestNative {
 void input(Paper p,int a,int tool,float x,float y, int count){
  MotionEvent.PointerProperties[] props=new MotionEvent.PointerProperties[count];MotionEvent.PointerCoords[] cs=new MotionEvent.PointerCoords[count];
  for(int i=0;i<count;i++){props[i]=new MotionEvent.PointerProperties();props[i].id=i;props[i].toolType=tool;cs[i]=new MotionEvent.PointerCoords();cs[i].x=x+i*70;cs[i].y=y;cs[i].pressure=.6f;}
  MotionEvent e=MotionEvent.obtain(1,10,a,count,props,cs,0,0,1,1,1,0,android.view.InputDevice.SOURCE_TOUCHSCREEN,0);p.onTouchEvent(e);e.recycle();
 }
 void testInk(Study s)throws Exception{
  int[] turned={0};Paper p=new Paper(s,v->turned[0]+=v);s.frame.removeAllViews();s.frame.addView(p);
  Bitmap b=Bitmap.createBitmap(800,1120,Bitmap.Config.ARGB_8888);b.eraseColor(Color.WHITE);
  File f=new File(s.getCacheDir(),"ink-test");p.bind(b,f);p.layout(0,0,700,600);p.draw(new Canvas(b));
  for(boolean keep:new boolean[]{true,false}){p.permanent=keep;input(p,0,2,100,100,1);input(p,2,2,155,100,1);input(p,1,2,210,100,1);}
  Assert.assertEquals(2,p.lines.size());p.wipe();Assert.assertEquals(1,p.lines.size());Assert.assertTrue(p.lines.get(0).keep);p.undo(false);Assert.assertEquals(2,p.lines.size());p.bind(b,f);Assert.assertEquals(2,p.lines.size());
  Assert.assertEquals(1,p.writes);
  p.wipe();p.bind(b,new File(s.getCacheDir(),"page2"));p.bind(b,f);
  Assert.assertEquals(1,p.lines.size());input(p,0,2,150,200,1);input(p,1,2,255,200,1);
  Assert.assertTrue(p.recover());Assert.assertEquals(3,p.lines.size());Assert.assertFalse(p.recover());
  int before=p.writes;
  for(int j=0;j<150;j++){input(p,0,2,110,j+80,1);input(p,1,2,200,j+80,1);}
  p.bind(b,f);Assert.assertEquals(before+1,p.writes);Assert.assertEquals(153,p.lines.size());
  p.locked=true;input(p,0,1,400,350,1);input(p,2,1,100,100,1);input(p,1,1,100,100,1);Assert.assertEquals(0,turned[0]);Assert.assertEquals(0f,p.cy,.01f);
  input(p,261,1,400,350,2);input(p,2,1,400,200,2);input(p,262,1,400,200,2);Assert.assertEquals(-150f,p.cy,.01f);
  input(p,261,1,400,350,2);input(p,2,1,200,350,2);input(p,262,1,200,350,2);Assert.assertEquals(1,turned[0]);
 }
 Bitmap examplePage(Study s){
  Bitmap img=Bitmap.createBitmap(800,1100,Bitmap.Config.ARGB_8888);Canvas cv=new Canvas(img);cv.drawColor(Color.WHITE);
  Paint p=new Paint(3);p.setTypeface(s.faceFont);p.setColor(0xffedf5f9);cv.drawRect(36,40,764,128,p);
  p.setColor(0xff13607b);p.setTextSize(25);cv.drawText("예제  02      제조원가의 흐름",64,92,p);
  p.setTextSize(21);p.setColor(0xff203044);cv.drawText("다음 자료를 이용해 당기제품제조원가를 구하시오.",64,195,p);
  String[] rows={"기초 재공품","직접재료원가","직접노무원가","제조간접원가","기말 재공품"};
  String[] amounts={"120,000","350,000","280,000","180,000","90,000"};
  for(int i=0;i<5;i++){p.setColor(0xffd3dce0);cv.drawLine(65,247+52*i,720,247+52*i,p);p.setColor(0xff283845);
   cv.drawText(rows[i],86,281+52*i,p);cv.drawText(amounts[i]+" 원",538,281+52*i,p);}
  p.setColor(0xffb1bac0);cv.drawLine(65,507,720,507,p);return img;
 }
 void shot(Study s,String id)throws Exception{
  s.body.animate().cancel();s.body.setAlpha(1f);s.body.setTranslationY(0);View v=s.frame;int w=2800,h=1752;
  v.measure(View.MeasureSpec.makeMeasureSpec(w,1073741824),View.MeasureSpec.makeMeasureSpec(h,1073741824));
  v.layout(0,0,w,h);
  Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
  v.draw(new Canvas(b));try(FileOutputStream f=new FileOutputStream("/tmp/"+id+".png")){b.compress(Bitmap.CompressFormat.PNG,100,f);}b.recycle();
 }
 void dialogShot(View v,String id)throws Exception{
  int w=1660,h=1470;
  v.measure(View.MeasureSpec.makeMeasureSpec(w,1073741824),View.MeasureSpec.makeMeasureSpec(h,1073741824));
  v.layout(0,0,w,h);
  Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
  v.draw(new Canvas(b));try(FileOutputStream f=new FileOutputStream("/tmp/"+id+".png")){b.compress(Bitmap.CompressFormat.PNG,100,f);}b.recycle();
 }
 void waitIO(Study s)throws Exception{
  s.io.submit(()->{}).get(10,java.util.concurrent.TimeUnit.SECONDS);
  org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
 }
 void inkRestore(Study s)throws Exception{
  File archive=File.createTempFile("test",".zip",s.getCacheDir());
  File page=s.file("ink-financeP-456");
  org.json.JSONObject old=s.data.marks;
  try(java.util.zip.ZipOutputStream zip=new java.util.zip.ZipOutputStream(new FileOutputStream(archive))){
   zip.putNextEntry(new java.util.zip.ZipEntry("marks.json"));
   zip.write(Data.obj("sample","○").toString().getBytes("UTF-8"));zip.closeEntry();
   zip.putNextEntry(new java.util.zip.ZipEntry(page.getName()));zip.write(new byte[4]);zip.closeEntry();
  }
  Backup legacy=new Backup(s);legacy.load(new FileInputStream(archive),null);legacy.apply(Backup.PAGES);
  Assert.assertEquals(4L,page.length());Assert.assertSame(old,s.data.marks);
  legacy=new Backup(s);legacy.load(new FileInputStream(archive),null);legacy.apply(Backup.BOTH);
  Assert.assertEquals("○",s.data.marks.getString("sample"));
  ByteArrayOutputStream out=new ByteArrayOutputStream();String source=s.data.pack();
  Assert.assertTrue(Backup.save(s.getFilesDir(),source,out,null)>0);
  byte[] bytes=out.toByteArray();
  for(int mode:new int[]{Backup.PAGES,Backup.RECORDS,Backup.BOTH}){
   s.data.marks.put("sample","×");page.delete();
   Backup b=new Backup(s);b.load(new ByteArrayInputStream(bytes),null);
   Assert.assertFalse(b.stamp.isEmpty());b.apply(mode);
   Assert.assertEquals(mode==Backup.PAGES?"×":"○",s.data.marks.getString("sample"));
   Assert.assertEquals(mode!=Backup.RECORDS,page.exists());
  }
  Backup json=new Backup(s);json.load(new ByteArrayInputStream(source.getBytes("UTF-8")),null);
  Assert.assertNotNull(json.records);Assert.assertTrue(json.pages.isEmpty());json.apply(Backup.RECORDS);
  s.data.marks.put("sample","△");
  Backup broken=new Backup(s);
  try{broken.load(new ByteArrayInputStream(java.util.Arrays.copyOf(bytes,bytes.length/2)),null);Assert.fail();}catch(IOException expected){broken.clear();}
  Assert.assertEquals("△",s.data.marks.getString("sample"));
  s.data.marks=old;s.save();page.delete();archive.delete();
 }
 @Test public void timeoutAndNotifications45()throws Exception{
  var c=Robolectric.buildActivity(Study.class);
  Study s=c.get();s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());c.create().start().resume().visible();
  s.prefs.edit().putBoolean("autoEnabled",false).apply();s.kind="lecture";s.sub=Data.FIN;
  s.startFocus("");s.end=System.currentTimeMillis()-500;s.start=s.end-1800000;
  s.prefs.edit().putLong("start",s.start).putLong("end",s.end).apply();
  String id=s.timerId;
  var alarm=new FocusAlarm();var manager=s.getSystemService(android.app.NotificationManager.class);
  Assert.assertEquals(android.app.NotificationManager.IMPORTANCE_HIGH,manager.getNotificationChannel(FocusAlarm.CHANNEL).getImportance());
  Study.visible=true;alarm.onReceive(s,null);Assert.assertEquals(0,manager.getActiveNotifications().length);
  Study.visible=false;alarm.onReceive(s,null);Assert.assertEquals(1,manager.getActiveNotifications().length);
  Study.visible=true;s.timeUp();Assert.assertEquals(0L,s.end);Assert.assertEquals(0,manager.getActiveNotifications().length);
  var finished=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();
  Assert.assertTrue(finished.isShowing());java.util.ArrayList<View> options=new java.util.ArrayList<>();
  finished.getWindow().getDecorView().findViewsWithText(options,"강의 완료",View.FIND_VIEWS_WITH_TEXT);Assert.assertEquals(1,options.size());finished.dismiss();
  Assert.assertFalse(s.prefs.contains("unwrittenEnd"));
  int total=0;for(int i=0;i<2;i++)total+=s.data.total(s.today().minusDays(i));Assert.assertEquals(30,total);
  s.prefs.edit().putLong("start",System.currentTimeMillis()-1800000).putLong("end",System.currentTimeMillis()+5000).putString("id",id).putLong("unwrittenEnd",System.currentTimeMillis()).apply();
  c.pause().stop().destroy();var again=Robolectric.buildActivity(Study.class);Study next=again.get();
  next.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());again.create().start().resume().visible();
  Assert.assertEquals(0L,next.end);Assert.assertEquals(30,next.data.total(next.today())+next.data.total(next.today().minusDays(1)));
  again.pause().stop().destroy();
 }
 @Test @Config(qualifiers="w700dp-h876dp-land-xhdpi") public void splitWindow45()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Data d=s.data;LocalDate t=LocalDate.now();for(int i=1;i<13;i++)d.register(Data.FIN,"범위 "+i,i,i,t);
  for(Runnable tab:new Runnable[]{s::home,s::board,s::shelf,s::report,s::recovery,s::settings}){
   tab.run();s.frame.measure(View.MeasureSpec.makeMeasureSpec(1400,1073741824),View.MeasureSpec.makeMeasureSpec(1752,1073741824));
   s.frame.layout(0,0,1400,1752);
   if(s.screen.equals("home")){
    View diary=named(s.frame,"일기 보기");Rect shown=new Rect();diary.getDrawingRect(shown);
    s.frame.offsetDescendantRectToMyCoords(diary,shown);
    Assert.assertTrue(shown.toString(),shown.bottom<=s.frame.getHeight());
   }
   Assert.assertTrue(s.compact);Assert.assertTrue(s.body.getHeight()>0);
  }
  s.board();Assert.assertNotNull(s.chosen);s.reviewLog(s.chosen);
  var box=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();Assert.assertTrue(box.isShowing());box.dismiss();
  c.pause().stop().destroy();
 }
 static android.widget.TextView named(View root,String label){
  java.util.ArrayList<View> views=new java.util.ArrayList<>();
  root.findViewsWithText(views,label,View.FIND_VIEWS_WITH_TEXT);
  for(View v:views)if(v instanceof android.widget.TextView&&((android.widget.TextView)v).getText().toString().equals(label))return (android.widget.TextView)v;
  throw new AssertionError(label);
 }
 static void legible(Study s,android.widget.TextView btn){
  Assert.assertTrue(btn.getText()+" height="+btn.getHeight(),btn.getHeight()>=s.dp(48));
  Assert.assertTrue(btn.getLayout().getHeight()<=btn.getHeight()-btn.getPaddingBottom()-btn.getPaddingTop());
  for(int i=0;i<btn.getLineCount();i++)Assert.assertEquals(0,btn.getLayout().getEllipsisCount(i));
 }
 @Test public void tabletControls46()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Data d=s.data;LocalDate t=s.today();
  d.register(Data.FIN,"13–16",18,24,t.minusDays(6));d.register(Data.FIN,"21–24",32,34,t.minusDays(3));
  long now=t.atTime(12,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
  for(int i=0;i<6;i++){
   long time=now-86400000L*i;
   d.focus(time-60000L*(75+i*26),time,"재무","lecture","x"+i,true);
   d.focus(time,time+60000L*(68+i*10),"재무","review","y"+i,true);
  }
  s.home();shot(s,"home46");
  var journal=(android.widget.EditText)((ViewGroup)named(s.frame,"일기 보기").getParent()).getChildAt(0);
  Assert.assertEquals("오늘의 한 줄",journal.getHint().toString());
  legible(s,journal);Assert.assertEquals(0,journal.getScrollY());
  Assert.assertFalse(journal.canScrollVertically(1)||journal.canScrollVertically(-1));
  Rect bounds=new Rect();journal.getDrawingRect(bounds);s.frame.offsetDescendantRectToMyCoords(journal,bounds);Assert.assertTrue(bounds.toString(),bounds.bottom<=s.frame.getHeight());
  journal.setText("재무 13–16강, 패턴 18 예제부터 다시 풀어 봤다. 다음에는 객관식 홀수 문제에 표시해 둔 풀이를 다시 확인해 보기.");
  shot(s,"longLine46");legible(s,journal);
  Assert.assertTrue(journal.getLineCount()>=2);
  Assert.assertFalse(journal.canScrollVertically(1)||journal.canScrollVertically(-1));
  s.home();shot(s,"draft46");named(s.frame,"저장").performClick();
  Assert.assertTrue(d.logs.getJSONObject(t.toString()).getString("diary").contains("18 예제"));
  s.board();shot(s,"week46");
  final String before=s.chosen.key();
  var next=named(s.frame,"재무 21–24강");
  ((View)next.getParent().getParent()).performClick();
  Assert.assertNotEquals(before,s.chosen.key());Assert.assertEquals("week",s.screen);Assert.assertEquals(0,s.end);
  Assert.assertTrue(((View)named(s.frame,"재무 21–24강").getParent().getParent()).isSelected());
  for(String glyph:new String[]{"▷","○","›","퀘스트"}){
   java.util.ArrayList<View> views=new java.util.ArrayList<>();
   s.frame.findViewsWithText(views,glyph,View.FIND_VIEWS_WITH_TEXT);
   for(View v:views)if(v instanceof android.widget.TextView&&((android.widget.TextView)v).getText().toString().contains(glyph))
    Assert.assertEquals("›",((android.widget.TextView)v).getText().toString());
  }
  d.root.put("quests","{"+(char)34+"test"+(char)34+":[]}");
  s.settings();shot(s,"settings46");
  java.util.ArrayList<View> old=new java.util.ArrayList<>();
  s.frame.findViewsWithText(old,"퀘스트",View.FIND_VIEWS_WITH_TEXT);Assert.assertTrue(old.isEmpty());
  for(String label:new String[]{"전체 백업","파일에서 복원","PC와 이전 앱","휴가 관리","회복지원 기준","과목 관리","집중 종료 알림"})Assert.assertTrue(named(s.frame,label).isShown());
  Assert.assertTrue(new org.json.JSONObject(d.pack()).getString("quests").contains("test"));
  int[] accepted={0};
  for(String label:new String[]{"한 줄 남기기","수강 삭제","자습 시작","기존 기록으로 돌아가기"}){
   s.ask("흐름이 끊겼을 때","마지막으로 읽은 줄을 찾고, 그다음에 필요한 계산 하나만 적어 봐요.",label,()->accepted[0]++);
   var dlg=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();
   var root=dlg.getWindow().getDecorView();
   root.measure(View.MeasureSpec.makeMeasureSpec(s.dp(492),View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(s.dp(680),View.MeasureSpec.AT_MOST));
   root.layout(0,0,root.getMeasuredWidth(),root.getMeasuredHeight());
   legible(s,named(root,"취소"));legible(s,named(root,label));
   if(label.equals("한 줄 남기기")){
    Bitmap b=Bitmap.createBitmap(root.getWidth(),root.getHeight(),Bitmap.Config.ARGB_8888);
    root.draw(new Canvas(b));try(FileOutputStream f=new FileOutputStream("/tmp/confirm46.png")){b.compress(Bitmap.CompressFormat.PNG,100,f);}b.recycle();
   }
   named(root,label.equals("자습 시작")?label:"취소").performClick();
   Assert.assertFalse(dlg.isShowing());
  }
  Assert.assertEquals(1,accepted[0]);
  s.changeTheme();shot(s,"lightSettings46");s.home();shot(s,"lightHome46");
  c.pause().stop().destroy();
 }
 @Test public void releaseManifest()throws Exception{
  String sha=String.join("",java.util.Collections.nCopies(64,"b"));
  org.json.JSONObject j=Data.obj("code",10802,"version","1.8.2","sha256",sha);
  Assert.assertTrue(new Updates.Release(j).url().endsWith("/android-v1.8.2/HumanOS-1.8.2.apk"));
  Assert.assertFalse(Updates.allowed(new java.net.URL("http://github.com")));
  Assert.assertFalse(Updates.allowed(new java.net.URL("https://github.com.example.org")));
  Assert.assertTrue(Updates.allowed(new java.net.URL("https://release-assets.githubusercontent.com")));
  j.put("version","1/../../bad");try{new Updates.Release(j);Assert.fail();}catch(IOException expected){}
 }
 @Test public void screens()throws Exception{
  var c=Robolectric.buildActivity(Study.class);
  Study s=c.get();s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();
  Assert.assertNotNull(s.data);
  LocalDate t=LocalDate.now();Data d=s.data;
  for(int i=0;i<16;i++){long stop=t.minusDays(i).atTime(15,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();long ms=60000L*(i==0?130:(i*29)%290);d.focus(stop-ms,stop,"재무","lecture","l"+i,true);d.focus(stop,stop+60000L*(i==0?122:(i*61)%205),"원가","review","r"+i,true);}
  d.register("원가","01–02",1,2,t.minusDays(3));d.register("재무","37–39",37,39,t.minusDays(13));d.register("재무","07–10",7,10,t.minusDays(2));
  d.register("원가","03–04",3,4,t.minusDays(1));d.register("재무","11–12",11,12,t.minusDays(4));
  for(Data.Round a:d.range(null,t.minusDays(1)))a.finish(true);
  for(Data.Round a:d.range(t,t))if(a.day()==4){int z=0;for(Data.Q q:d.queue(a)){if(z++==4)break;d.mark(a,q,"○");}}
  for(int i=13;i<23;i++)d.register("재무","추가 "+i,i,i,t);Assert.assertTrue(d.range(t,t).size()>=12);
  Continuity engine=new Continuity(d);engine.event(t.minusDays(3).atTime(9,0),new org.json.JSONArray(),"delay");engine.timeline(t);
  Trend graph=new Trend(s,t.minusDays(6),7,true);Assert.assertTrue(graph.variable[3]);Assert.assertTrue(graph.b[3]>0);Assert.assertEquals(d.total(t),graph.a[6]);
  s.home();shot(s,"orbit-home");
  for(String name:new String[]{"생활 기록","생각 정리","식사 타이머"}){java.util.ArrayList<View> old=new java.util.ArrayList<>();s.frame.findViewsWithText(old,name,View.FIND_VIEWS_WITH_TEXT);Assert.assertTrue(old.isEmpty());}
  Assert.assertEquals("05:00",s.timeInput("500"));Assert.assertTrue(s.addLine("한 줄 테스트"));Assert.assertTrue(d.logs.getJSONObject(t.toString()).getString("diary").contains("한 줄 테스트"));
  s.report();shot(s,"growth");s.recovery();shot(s,"recover");s.settings();shot(s,"setup");java.util.ArrayList<View> found=new java.util.ArrayList<>();
  s.frame.findViewsWithText(found,"전체 백업",View.FIND_VIEWS_WITH_TEXT);
  Assert.assertEquals(1,found.size());Assert.assertTrue(found.get(0).getHeight()>=90);
  s.rangeDays=14;s.recovery();shot(s,"fourteen");s.rangeDays=4;s.recovery();shot(s,"four");
  s.month=LocalDate.of(2026,12,1);s.home();shot(s,"december");s.month=LocalDate.of(2026,8,1);s.home();shot(s,"sixweeks");s.month=t.withDayOfMonth(1);s.board();shot(s,"orbit-week");
  s.review=s.chosen;s.queue=d.queue(s.review);s.batch();
  var popup=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();
  Assert.assertTrue(popup.isShowing());
  var root=popup.getWindow().getDecorView();
  root.measure(View.MeasureSpec.makeMeasureSpec(1340,1073741824),View.MeasureSpec.makeMeasureSpec(1680,1073741824));root.layout(0,0,1340,1680);
  Bitmap view=Bitmap.createBitmap(1340,1680,Bitmap.Config.ARGB_8888);root.draw(new Canvas(view));
  try(FileOutputStream f=new FileOutputStream("/tmp/batch41.png")){view.compress(Bitmap.CompressFormat.PNG,100,f);}view.recycle();
  popup.dismiss();
  s.changeTheme();Assert.assertTrue(s.light());Assert.assertEquals("week",s.screen);shot(s,"light41");s.changeTheme();
  s.shelf();shot(s,"orbit-shelf");Study.Work work=s.busy("재무 패턴 연결");s.update(work,"1 / 3   PDF 저장 중","64 MB / 100 MB",64);Assert.assertEquals(64,work.progress.getProgress());s.finishWork(work,()->{});Assert.assertNull(s.work);
  s.sub="원가";s.kind="review";Data.Round active=d.range(t,t).get(0);s.startFocus(active.key());s.start-=120000;s.stop(false);Assert.assertTrue(active.at(active.day(),false).getJSONObject("timer").getLong("spent")>=120000);s.home();
  File book=s.pdf("financeP");
  java.nio.file.Files.copy(java.nio.file.Path.of("../native/tests/fixture.pdf"),book.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  // Robolectric API 34 has no working platform pdfium. Exercise the cache path using a pre-rendered page.
  Bitmap bmp=BitmapFactory.decodeFile("../native/tests/fixture.png");Assert.assertEquals(800,bmp.getWidth());s.cache.put("financeP:1",bmp);
  s.prefs.edit().putInt("financePcount",2).apply();s.readBook("financeP");Assert.assertEquals(1,s.page);Assert.assertTrue(s.paper.permanent);s.startFocus("");Assert.assertEquals("종료",s.exitReader.getText().toString());shot(s,"reader36");s.high.performClick();Assert.assertEquals(1,s.paper.tool);s.penLabel.performClick();Assert.assertEquals(0,s.paper.tool);s.stop(false);s.question();Assert.assertTrue(org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().isShowing());org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().dismiss();s.home();
  s.startFocus("");long first=s.end;s.startFocus("");Assert.assertEquals(first,s.end);s.stop(false);Assert.assertEquals(0L,s.end);testInk(s);inkSafety45(s);s.home();
  s.reviewLog(active);var dialog44=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();dialogShot(dialog44.getWindow().getDecorView(),"record44");dialog44.dismiss();
  for(Runnable op:new Runnable[]{s::rules,s::holidays,()->s.manage(1),()->s.manage(2),()->s.reviewLog(active),()->s.editLife(t),()->s.normalForm("세법"),()->s.manualDay(t),s::pc,s::jot,()->s.lifeForm(1),s::redistribute,()->s.courseActions(active)}){
    op.run();var dlg=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();
    Assert.assertTrue(dlg.isShowing());dlg.dismiss();
  }
  inkRestore(s);s.save();int count=d.range(t,t).size();
  Continuation.worker.submit(()->{}).get();
  Assert.assertTrue(Continuation.history(s.getFilesDir()).length>0);
  for(int i=4;i>=0;i--)Continuation.create(s.getFilesDir(),s.data.pack(),t.minusDays(i));
  File[] history=Continuation.history(s.getFilesDir());Assert.assertEquals(3,history.length);
  Assert.assertTrue(history[2].getName().contains(t.minusDays(2).toString()));
  Backup restored=new Backup(s);restored.load(new FileInputStream(history[0]),null);
  Assert.assertEquals(count,restored.records.range(t,t).size());restored.clear();
  s.settings();shot(s,"backup43");
  s.review=active;s.queue=d.queue(active);s.idx=1;s.sub=active.sub();s.kind="review";
  Data.Q q=s.queue.get(1);s.pat=q.n;String k=s.bookKey(s.sub,q.obj());
  java.nio.file.Files.copy(book.toPath(),s.pdf(k).toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  s.cache.put(k+":"+q.page,examplePage(s));s.prefs.edit().putInt(k+"count",q.page).apply();
  s.reader(k,q.page);s.startFocus(active.key());
  shot(s,"reviewReader45");Assert.assertTrue(s.score(q,"△"));s.refreshGrade();Assert.assertTrue(s.gradeButtons.getChildAt(1).isSelected());
  s.batch();var markTable=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();markTable.dismiss();
  s.togglePad();Assert.assertNotNull(s.practice);shot(s,"pad45");
  Paper pad=s.practice.pad;input(pad,0,2,100,100,1);input(pad,2,2,120,150,1);input(pad,1,2,150,200,1);
  Assert.assertEquals(1,pad.lines.size());Assert.assertEquals(0,s.paper.lines.size());
  var padFile=pad.file;s.practice.high.performClick();Assert.assertEquals(1,pad.tool);
  s.practice.clear.performClick();Assert.assertEquals(0,pad.lines.size());Assert.assertEquals(0,s.paper.lines.size());
  s.practice.undo.performClick();Assert.assertEquals(1,pad.lines.size());
  s.practice.redo.performClick();Assert.assertTrue(pad.lines.isEmpty());
  s.practice.undo.performClick();Assert.assertEquals(1,pad.lines.size());
  s.requested=q.page-1;s.bindPage(k,q.page-1,q.page,bmp);
  Assert.assertEquals(padFile,pad.file);Assert.assertEquals(1,pad.lines.size());
  Assert.assertEquals("문제로 복귀",s.nextQuestion.getText().toString());
  s.requested=q.page;s.bindPage(k,q.page,q.page,examplePage(s));Assert.assertEquals(1,pad.lines.size());
  s.togglePad();Assert.assertNull(s.practice);
  s.togglePad();Assert.assertEquals(1,s.practice.pad.lines.size());Assert.assertEquals(padFile,s.practice.pad.file);
  Assert.assertTrue(padFile.getName().matches(Backup.INK));
  Assert.assertTrue(("ink-pad-"+k+"-"+q.page).matches(Backup.INK));
  Assert.assertFalse(("ink-"+k+"-"+q.page+"-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa").matches(Backup.INK));
  Assert.assertFalse(("../"+padFile.getName()).matches(Backup.INK));
  s.togglePad();
  s.paper.zoom=1.4f;s.home();shot(s,"activeHome45");
  java.util.ArrayList<View> currentViews=new java.util.ArrayList<>();
  s.frame.findViewsWithText(currentViews,"4 / "+s.queue.size()+" 문항",View.FIND_VIEWS_WITH_TEXT);Assert.assertFalse(currentViews.isEmpty());
  s.selected=t;s.pickKey=active.key();s.board();
  Assert.assertEquals(q.text(),s.readingTask(s.chosen,d.queue(s.chosen)).text());
  currentViews.clear();s.frame.findViewsWithText(currentViews,q.text()+" 계속",View.FIND_VIEWS_WITH_TEXT);
  Assert.assertFalse(currentViews.isEmpty());s.home();s.resume();
  Assert.assertEquals("reader",s.screen);Assert.assertEquals(q.page,s.page);Assert.assertEquals(1,s.idx);Assert.assertEquals(1.4f,s.paper.zoom,.01f);s.paper.layout(0,0,1000,700);s.paper.zoom=2;s.paper.cx=80;s.paper.cy=-255;
  s.startFocus(active.key());long ends=s.end;
  c.pause().stop().destroy();
  var again=Robolectric.buildActivity(Study.class);
  Study reopened=again.get();reopened.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  reopened.cache.put(k+":"+q.page,bmp);
  again.create().start().resume().visible();
  Assert.assertEquals(count,reopened.data.range(t,t).size());
  Assert.assertEquals("reader",reopened.screen);Assert.assertEquals(q.page,reopened.page);
  Assert.assertEquals(1,reopened.idx);Assert.assertEquals(active.key(),reopened.review.key());
  Assert.assertEquals(ends,reopened.end);
  reopened.paper.layout(0,0,1000,700);reopened.paper.draw(new Canvas(Bitmap.createBitmap(1000,700,Bitmap.Config.ARGB_8888)));
  Assert.assertEquals(-255,reopened.paper.cy,.1f);Assert.assertEquals(80,reopened.paper.cx,.1f);
  Assert.assertEquals(2,reopened.paper.zoom,.01f);
  reopened.home();Assert.assertFalse(Continuation.resume(reopened));reopened.stop(false);
  reopened.cache.put("financeP:1",bmp);reopened.prefs.edit().putInt("financePcount",1).apply();
  reopened.readBook("financeP");Continuation.remember(reopened);Assert.assertTrue(Continuation.resume(reopened));
  Assert.assertNull(reopened.review);Assert.assertEquals(0L,reopened.end);
  reopened.home();reopened.prefs.edit().putString("openBook","financeP").putString("openRound","gone").apply();
  Assert.assertFalse(Continuation.resume(reopened));
  again.pause().stop().destroy();
 }
 @Test public void backupAndScheduling45()throws Exception{
  var c=Robolectric.buildActivity(Study.class);
  Study s=c.get();s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());c.create().start().resume().visible();
  Data d=s.data;LocalDate today=LocalDate.of(2026,11,2);
  d.register(Data.FIN,"1",1,1,today);Records records=new Records(d);
  Assert.assertTrue(records.plan(today,true,2).isEmpty());
  d.register(Data.COST,"2",2,2,today.minusDays(1));
  var plan=records.plan(today,false,1);
  Assert.assertEquals(1,plan.size());Assert.assertEquals(today.plusDays(1),plan.values().iterator().next());
  long from=today.minusDays(1).atTime(23,50).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
  d.focus(from,from+1200000L,Data.FIN,"lecture","late",true);
  try{records.manual(today,LocalTime.of(0,1),LocalTime.of(0,20),Data.FIN,"lecture");Assert.fail();}catch(IllegalArgumentException expected){}
  records.manual(today,LocalTime.of(0,10),LocalTime.of(0,20),Data.FIN,"lecture");
  Assert.assertEquals(10,d.total(today));
  File pad=s.file("ink-pad-financeP-1"),page=s.file("ink-financeP-1");
  java.nio.file.Files.write(pad.toPath(),new byte[4]);s.save();
  ByteArrayOutputStream out=new ByteArrayOutputStream();Backup.save(s.getFilesDir(),d.pack(),out,null);
  Backup b=new Backup(s);b.load(new ByteArrayInputStream(out.toByteArray()),null);
  Assert.assertTrue(pad.delete());b.apply(Backup.PAGES);Assert.assertEquals(4,pad.length());Assert.assertSame(d,s.data);
  String original=s.data.pack();File pending=s.file(Backup.PENDING);Assert.assertTrue(pending.mkdir());
  Backup.stage(pending,pad);Backup.stage(pending,page);Backup.stage(pending,s.file("study"));
  java.nio.file.Files.write(pad.toPath(),new byte[12]);java.nio.file.Files.write(page.toPath(),new byte[4]);Study.write(s.file("study"),"{}");
  Backup.recover(s);Backup.recover(s);
  Assert.assertEquals(4,pad.length());Assert.assertFalse(page.exists());Assert.assertEquals(original,Study.read(new FileInputStream(s.file("study"))));
  Assert.assertFalse(pending.exists());s.prefs.edit().putBoolean("autoEnabled",false).apply();c.pause().stop().destroy();
 }
 void inkSafety45(Study s)throws Exception{
  int[] turned={0};Paper p=new Paper(s,v->turned[0]+=v);
  s.frame.removeAllViews();s.frame.addView(p);
  Bitmap page=Bitmap.createBitmap(800,1100,Bitmap.Config.ARGB_8888);
  File f=new File(s.getCacheDir(),"ink-cancel45");
  p.bind(page,f);p.layout(0,0,700,600);p.draw(new Canvas(page));
  input(p,0,2,100,100,1);input(p,1,2,210,100,1);
  Assert.assertEquals(1,p.lines.size());p.tool=4;
  input(p,0,2,150,100,1);Assert.assertEquals(0,p.lines.size());
  Assert.assertTrue(p.flush());input(p,3,2,150,100,1);
  Assert.assertEquals(1,p.lines.size());Assert.assertEquals(1,p.undo.size());
  p.bind(page,f);Assert.assertEquals(1,p.lines.size());
  input(p,0,2,150,100,1);input(p,1,2,150,100,1);Assert.assertTrue(p.lines.isEmpty());
  p.undo(false);Assert.assertEquals(1,p.lines.size());Assert.assertTrue(p.flush());
  p.zoom=2;p.locked=true;p.draw(new Canvas(page));
  input(p,261,1,400,350,2);input(p,2,1,200,350,2);input(p,262,1,200,350,2);
  Assert.assertEquals(0,turned[0]);Assert.assertEquals(-200f,p.cx,.01f);
  File invalid=new File(s.getCacheDir(),"ink-malformed45");
  try(DataOutputStream bad=new DataOutputStream(new FileOutputStream(invalid))){bad.writeInt(-1);}
  p.bind(page,invalid);Assert.assertNull(p.file);
  p.tool=0;input(p,0,2,100,100,1);input(p,1,2,200,100,1);
  Assert.assertTrue(p.lines.isEmpty());Assert.assertEquals(4L,invalid.length());
 }
 static void layout47(Study s){
  View root=s.frame;
  int w=s.dp(s.getResources().getConfiguration().screenWidthDp),h=s.dp(s.getResources().getConfiguration().screenHeightDp);
  root.measure(View.MeasureSpec.makeMeasureSpec(w,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(h,View.MeasureSpec.EXACTLY));root.layout(0,0,w,h);
 }
 static View byDesc(View root,String desc){
  if(desc.contentEquals(root.getContentDescription()==null?"":root.getContentDescription()))return root;
  if(root instanceof ViewGroup){
   ViewGroup g=(ViewGroup)root;
   for(int i=0;i<g.getChildCount();i++){View v=byDesc(g.getChildAt(i),desc);if(v!=null)return v;}
  }
  return null;
 }
 @Test public void calendarAndQueue47() throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());c.create().start().resume().visible();
  s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Assert.assertEquals(4,s.monthRows(LocalDate.of(2026,2,1)));
  Assert.assertEquals(5,s.monthRows(LocalDate.of(2028,2,1)));
  Assert.assertEquals(6,s.monthRows(LocalDate.of(2026,8,1)));
  LocalDate t=s.today();Data d=s.data;
  for(int i=0;i<12;i++)d.register(Data.FIN,"추가 "+(i+1),i+1,i+1,t);
  for(LocalDate first:new LocalDate[]{LocalDate.of(2028,2,1),LocalDate.of(2026,8,1),LocalDate.of(2026,2,1),t.withDayOfMonth(1)}){
   s.month=first;s.home();layout47(s);
   LocalDate last=first.withDayOfMonth(first.lengthOfMonth());
   Assert.assertNotNull(byDesc(s.frame,s.ds(last)+" "+"일월화수목금토".charAt(last.getDayOfWeek().getValue()%7)+"요일"+(last.equals(t)?" 오늘 ":" ")+"기록 없음"));
   View diary=named(s.frame,"일기 보기");Rect r=new Rect();diary.getDrawingRect(r);s.frame.offsetDescendantRectToMyCoords(diary,r);
   Assert.assertTrue(first+" "+r,r.bottom<=s.frame.getHeight());
  }
  s.month=LocalDate.of(2026,12,1);s.home();
  byDesc(s.frame,"다음 달").performClick();Assert.assertEquals(LocalDate.of(2027,1,1),s.month);
  byDesc(s.frame,"이전 달").performClick();Assert.assertEquals(LocalDate.of(2026,12,1),s.month);
  named(s.frame,"오늘").performClick();Assert.assertEquals(t.withDayOfMonth(1),s.month);
  s.board();layout47(s);
  View row=(View)named(s.frame,"재무 추가 12강").getParent().getParent();
  android.widget.ScrollView list=(android.widget.ScrollView)row.getParent().getParent();
  Assert.assertTrue(list.canScrollVertically(1));list.scrollTo(0,10000);Assert.assertTrue(list.getScrollY()>0);
  row.performClick();layout47(s);org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
  Assert.assertTrue(s.chosen.title().contains("12"));Assert.assertEquals(0,s.end);
  Assert.assertTrue(((View)named(s.frame,"재무 추가 12강").getParent().getParent()).isSelected());
  s.pickKey="";s.selected=t.plusWeeks(2);s.week=s.selected.with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
  s.board();layout47(s);Assert.assertTrue(s.chosen==null||s.chosen.date().equals(s.selected));
  c.pause().stop().destroy();
 }
 @Test public void separateWork47()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Data d=s.data;LocalDate t=s.today();d.register(Data.COST,"01–02",1,2,t.minusDays(3));
  Data.Round a=d.range(t,t).get(0);s.review=a;s.queue=d.queue(a);s.kind="review";s.sub=Data.COST;
  Data.Q q=s.queue.get(0),next=s.queue.get(1);
  Assert.assertFalse(q.obj());Assert.assertFalse(next.obj());next.page=q.page;
  String k=s.bookKey(s.sub,false);File book=s.pdf(k);
  java.nio.file.Files.copy(java.nio.file.Path.of("../native/tests/fixture.pdf"),book.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  s.cache.put(k+":"+q.page,examplePage(s));s.prefs.edit().putInt(k+"count",q.page).apply();
  s.jump(0);s.padSwitch.performClick();shot(s,"blank47");
  PracticePad p=s.practice;
  Assert.assertNotNull(p);Assert.assertNull(byDesc(s.frame,"쪽 고정"));legible(s,p.clear);
  Assert.assertEquals(s.paper.getHeight(),p.pad.getHeight());
  Assert.assertEquals(s.paper.getWidth(),p.pad.getWidth()+s.dp(2),2);
  int[] pos=new int[2];p.clear.getLocationOnScreen(pos);Assert.assertTrue(pos[0]+p.clear.getWidth()<=s.frame.getWidth());
  input(p.pad,0,2,135,175,1);input(p.pad,2,2,220,205,1);input(p.pad,1,2,300,215,1);
  input(s.paper,0,2,210,310,1);input(s.paper,1,2,410,310,1);
  File old=s.file("ink-pad-"+k+"-"+q.page);
  Assert.assertEquals(1,p.pad.lines.size());Paper.write(old,p.pad.lines);
  s.jump(1);layout47(s);Assert.assertTrue(s.practice.pad.lines.isEmpty());Assert.assertNotEquals(p.sheet,s.practice.sheet);
  Assert.assertEquals(1,s.paper.lines.size());s.jump(0);layout47(s);p=s.practice;
  Assert.assertEquals(1,p.pad.lines.size());Assert.assertEquals(1,s.paper.lines.size());
  s.requested=q.page-1;s.bindPage(k,q.page-1,q.page,examplePage(s));
  Assert.assertFalse(s.gradeButtons.getChildAt(0).isEnabled());Assert.assertEquals(1,s.practice.pad.lines.size());
  p.pad.zoom=1.3f;p.pad.cy=-55;p.clear.performClick();
  s.nextQuestion.performClick();layout47(s);Assert.assertSame(p,s.practice);Assert.assertEquals(q.page,s.page);
  p.undo.performClick();Assert.assertEquals(-55,p.pad.cy,.1);Assert.assertEquals(1.3,p.pad.zoom,.01);
  p.redo.performClick();Assert.assertTrue(p.pad.lines.isEmpty());p.undo.performClick();
  Assert.assertTrue(s.gradeButtons.getChildAt(0).isEnabled());Assert.assertEquals(1,p.pad.lines.size());
  p.clear.performClick();Assert.assertTrue(p.pad.lines.isEmpty());Assert.assertEquals(1,s.paper.lines.size());Assert.assertTrue(old.length()>4);
  p.undo.performClick();Assert.assertEquals(1,p.pad.lines.size());
  Assert.assertTrue(s.flushPages());s.togglePad();s.togglePad();Assert.assertEquals(1,s.practice.pad.lines.size());
  android.content.res.Configuration before=new android.content.res.Configuration(s.getResources().getConfiguration());
  for(int width:new int[]{710,620,710,before.screenWidthDp}){
   android.content.res.Configuration now=new android.content.res.Configuration(before);
   now.screenWidthDp=width;s.getResources().updateConfiguration(now,null);s.onConfigurationChanged(now);layout47(s);
   Assert.assertEquals(width>=680,s.practice!=null);Assert.assertEquals(1,s.paper.lines.size());
   if(s.practice!=null){
    Assert.assertEquals(1,s.practice.pad.lines.size());legible(s,s.practice.clear);
    s.practice.clear.getLocationOnScreen(pos);Assert.assertTrue(pos[0]+s.practice.clear.getWidth()<=s.frame.getWidth());
   }
  }
  Assert.assertNotEquals(PracticePad.sheet(s,a,q),PracticePad.sheet(s,d.range(t.plusDays(3),t.plusDays(3)).get(0),q));
  ByteArrayOutputStream z=new ByteArrayOutputStream();Backup.save(s.getFilesDir(),s.data.pack(),z,null);
  Backup restore=new Backup(s);restore.load(new ByteArrayInputStream(z.toByteArray()),null);
  Assert.assertTrue(restore.pages.stream().anyMatch(f->f.getName().equals(old.getName())));
  String name=s.practice.sheet.getName();Assert.assertTrue(restore.pages.stream().anyMatch(f->f.getName().equals(name)));
  s.home();Assert.assertTrue(s.file(name).delete());restore.apply(Backup.PAGES);
  Assert.assertTrue(s.file(name).length()>4);s.jump(0);layout47(s);
  Assert.assertEquals(1,s.practice.pad.lines.size());s.practice.clear.performClick();s.togglePad();s.togglePad();
  Assert.assertTrue(s.practice.pad.lines.isEmpty());Assert.assertEquals(1,s.paper.lines.size());
  s.turn(1);Assert.assertEquals(q.page,s.requested);s.turn(0);Assert.assertEquals(1,s.paper.lines.size());
  s.startFocus(a.key());s.home();s.resume();layout47(s);Assert.assertEquals("reader",s.screen);Assert.assertNotNull(s.practice);
  s.stop(false);c.pause().stop().destroy();
 }
 static android.app.AlertDialog dialog48(){return org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();}
 static View dialogBody48(){return dialog48().getWindow().getDecorView();}
 static android.widget.EditText edit48(View v){
  if(v instanceof android.widget.EditText)return (android.widget.EditText)v;
  if(v instanceof ViewGroup){ViewGroup vg=(ViewGroup)v;
   for(int i=0;i<vg.getChildCount();i++){var field=edit48(vg.getChildAt(i));if(field!=null)return field;}
  }return null;
 }
 static void popup48(Study s,int width,String title)throws Exception{
  View v=dialogBody48();int w=s.dp(width);
  v.measure(View.MeasureSpec.makeMeasureSpec(w,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(s.dp(810),View.MeasureSpec.AT_MOST));
  int h=v.getMeasuredHeight();v.layout(0,0,w,h);
  Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);v.draw(new Canvas(b));
  try(FileOutputStream stream=new FileOutputStream("/tmp/"+title+".png")){b.compress(Bitmap.CompressFormat.PNG,100,stream);}b.recycle();
 }
 @Test public void bookToRegistration48()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Data d=s.data;LocalDate t=s.today();d.register(Data.FIN,"먼저 등록한 회차",20,21,t);
  s.sub=Data.FIN;s.kind="lecture";String k=s.bookKey(s.sub,false);
  java.nio.file.Files.copy(java.nio.file.Path.of("../native/tests/fixture.pdf"),s.pdf(k).toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  s.cache.put(k+":22",examplePage(s));s.prefs.edit().putInt(k+"page",22).putInt(k+"count",22).apply();
  s.home();layout47(s);named(s.frame,"강의 시작").performClick();layout47(s);
  Assert.assertTrue(s.end>0);Assert.assertNull(s.objectiveTab);Assert.assertEquals(22,s.page);
  s.pageLabel.performClick();var input=edit48(dialogBody48());input.setText("23");named(dialogBody48(),"이동").performClick();
  Assert.assertNotNull(input.getError());Assert.assertEquals(22,s.page);Assert.assertTrue(dialog48().isShowing());
  input.setText("22");named(dialogBody48(),"이동").performClick();Assert.assertFalse(dialog48().isShowing());
  s.cache.put("unused",examplePage(s));s.onTrimMemory(80);Assert.assertEquals(0,s.cache.size());Assert.assertNotNull(s.paper.image);
  s.timerActions();named(dialogBody48(),"닫기").performClick();Assert.assertTrue(s.end>0);Assert.assertEquals("reader",s.screen);
  s.start-=61000;s.timerActions();((View)named(dialogBody48(),"강의 완료 · 복습 등록").getParent().getParent()).performClick();
  Assert.assertEquals(0,s.end);Assert.assertEquals("reader",s.screen);
  var form=dialogBody48();edit48(form).setText("1–4강");var start=(android.widget.Spinner)byDesc(form,"시작 패턴");var finish=(android.widget.Spinner)byDesc(form,"마지막 패턴");
  start.setSelection(0);finish.setSelection(3);popup48(s,580,"reg48");
  named(form,"등록").performClick();layout47(s);Assert.assertEquals("week",s.screen);Assert.assertNotNull(s.chosen);
  Assert.assertEquals("재무 1–4",s.chosen.title());Assert.assertEquals(4,s.chosen.f.getJSONArray("patterns").length());
  Assert.assertEquals(2,d.range(t,t).size());Assert.assertEquals(1,d.total(t)+d.total(t.minusDays(1)));
  s.home();s.sub="재정학";s.kind="review";s.startFocus("");s.home();layout47(s);
  named(s.frame,"집중 종료").performClick();Assert.assertTrue(dialog48().isShowing());dialog48().dismiss();s.stop(false);
  c.pause().stop().destroy();
 }
 @Test public void dayAndDesk48()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Agenda a=s.agenda;
  a.update(LocalDateTime.of(2027,1,1,11,55));Assert.assertEquals("공부",a.plan.current().title);Assert.assertEquals("15:00",a.plan.next().time());
  a.update(LocalDateTime.of(2027,1,2,11,55));Assert.assertEquals("12:30",a.plan.next().time());
  a.update(LocalDateTime.of(2027,1,1,21,30));Assert.assertEquals("수면",a.plan.current().title);Assert.assertEquals("05:00",a.plan.next().time());
  a.update(LocalDateTime.of(2027,1,2,0,0));Assert.assertEquals("수면",a.plan.current().title);
  a.update(LocalDateTime.of(2027,1,2,5,0));Assert.assertEquals("05:30",a.plan.next().time());
  a.strip.performClick();popup48(s,520,"timetable48");named(dialogBody48(),"닫기").performClick();
  Assert.assertEquals("05:00",s.timeInput("5:00"));Assert.assertEquals("05:00",s.timeInput("500"));
  Assert.assertEquals(-1,s.sleepMinutes("28:00","05:00"));Assert.assertEquals(450,s.sleepMinutes("21:30","05:00"));
  var journal=edit48(s.frame);journal.setText("마지막 문제의 계산을 다시 확인했다.");
  named(s.frame,"수면 기록").performClick();var sleep=dialogBody48();
  var b=(android.widget.EditText)byDesc(sleep,"취침 시각");var w=(android.widget.EditText)byDesc(sleep,"기상 시각");
  b.setText("2999");w.setText("500");named(sleep,"수면 저장").performClick();Assert.assertTrue(dialog48().isShowing());
  b.setText("2130");w.setText("0500");popup48(s,460,"sleep48");
  if(LocalTime.now().getHour()<5)w.setText("0000");
  named(sleep,"수면 저장").performClick();Assert.assertFalse(dialog48().isShowing());
  Assert.assertEquals(s.today().minusDays(1).toString(),s.data.logs.getJSONObject(s.today().toString()).getString("bedDate"));
  named(s.frame,"저장").performClick();named(s.frame,"일기 보기").performClick();
  Assert.assertTrue(edit48(dialogBody48()).getText().toString().contains("마지막 문제"));popup48(s,610,"diary48");named(dialogBody48(),"닫기").performClick();
  LocalDate old=s.today().minusDays(1);
  s.homeDate=old;s.prefs.edit().putString("draft-"+old,"미완성 기록").apply();s.handler.removeCallbacks(s.tick);s.tick.run();layout47(s);
  Assert.assertEquals(s.today(),s.homeDate);Assert.assertEquals("",edit48(s.frame).getText().toString());
  s.editLife(old);Assert.assertEquals("미완성 기록",edit48(dialogBody48()).getText().toString());named(dialogBody48(),"일기 저장").performClick();
  Assert.assertFalse(s.prefs.contains("draft-"+old));Assert.assertEquals("미완성 기록",s.data.logs.getJSONObject(old.toString()).getString("diary"));
  c.pause().stop().destroy();
 }
 void pair49(Study s)throws Exception{
  s.prefs.edit().putBoolean("autoEnabled",false).apply();
  LocalDate t=s.today();Data d=s.data;
  d.register(Data.FIN,"13–16",18,24,t.minusDays(6));
  d.register(Data.FIN,"21–24",32,34,t.minusDays(3));
  for(var a:d.range(null,t.minusDays(1)))Data.set(a.r,"isCompleted",true);
  for(int i=1;i<=4;i++){
   long time=t.minusDays(i).atTime(12,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
   d.focus(time-60000L*(78+i*26),time,"재무","lecture","lx"+i,true);
   d.focus(time,time+60000L*(40+i*10),"재무","review","rx"+i,true);
  }
  s.thisWeek();s.pickKey="";s.board();layout47(s);
 }
 void fixture49(Study s,Data.Q q)throws Exception{
  String k=s.bookKey(s.chosen.sub(),q.obj());
  java.nio.file.Files.copy(java.nio.file.Path.of("../native/tests/fixture.pdf"),s.pdf(k).toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  s.prefs.edit().putInt(k+"count",q.obj()?591:486).apply();s.cache.put(k+":"+q.page,examplePage(s));
 }
 @Test public void opening49()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();pair49(s);
  Data.Round a=s.chosen;var qs=s.data.queue(a);var q=qs.get(0);
  Assert.assertEquals(18,q.n);Assert.assertEquals(134,q.page);fixture49(s,q);
  ((View)named(s.frame,"예제 1부터 풀기").getParent()).performClick();layout47(s);
  System.out.println("Tap pattern 18, Day "+a.day()+" page "+s.page+" timer active="+(s.end>0));
  Assert.assertEquals(q.page,s.page);Assert.assertEquals(0L,s.end);Assert.assertFalse(s.autoStart);
  Assert.assertTrue(s.target());Assert.assertEquals(0L,s.prefs.getLong("end",0L));
  s.gradeButtons.getChildAt(1).performClick();Assert.assertEquals("△",s.data.grade(a,q,7));
  fixture49(s,qs.get(1));s.nextQuestion.performClick();layout47(s);Assert.assertEquals(1,s.idx);Assert.assertEquals(0L,s.end);
  s.onBackPressed();layout47(s);Assert.assertEquals("week",s.screen);
  named(s.frame,"복습표").performClick();var list=dialogBody48();named(list,"예제 1 열기").performClick();layout47(s);
  Assert.assertEquals(0,s.idx);Assert.assertEquals(0L,s.end);
  s.clock.performClick();long end=s.end;String session=s.timerId;Assert.assertTrue(end>0);Assert.assertEquals(a.key(),s.timerKey);
  s.onBackPressed();layout47(s);Data.Q later=qs.stream().filter(x->x.n==19).findFirst().get();
  fixture49(s,later);s.openAt(a,qs,qs.indexOf(later));layout47(s);
  Assert.assertEquals(later.page,s.page);Assert.assertEquals(session,s.timerId);Assert.assertEquals(end,s.end);
  s.onBackPressed();layout47(s);Data.Round other=s.data.range(s.today(),s.today()).get(1);
  s.openAt(other,s.data.queue(other),0);named(dialogBody48(),"취소").performClick();
  Assert.assertEquals(session,s.timerId);Assert.assertEquals(end,s.end);Assert.assertEquals("week",s.screen);
  s.stop(false);s.pickKey=other.key();s.board();layout47(s);
  Data.Q otherQ=s.data.queue(other).get(0);fixture49(s,otherQ);named(s.frame,"복습 시작").performClick();
  Assert.assertEquals(otherQ.page,s.page);Assert.assertTrue(s.end>0);Assert.assertEquals(other.key(),s.timerKey);
  s.stop(false);c.pause().stop().destroy();
 }
 @Test public void leave49()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();pair49(s);LocalDate t=s.today();Data d=s.data;
  shot(s,"beforeWeek49");s.home();shot(s,"beforeHome49");s.holidays();popup48(s,630,"options49");
  named(dialogBody48(),"오늘 긴급휴가").performClick();popup48(s,492,"confirm49");named(dialogBody48(),"취소").performClick();
  Assert.assertFalse(d.holiday(t));Assert.assertEquals(2,d.range(t,t).size());
  Continuity engine=new Continuity(d);var leave=engine.plan(t,t,1,t.atTime(12,0));int count=engine.apply(leave,false);
  Assert.assertTrue(d.holiday(t));Assert.assertEquals(0,d.range(t,t).size());Assert.assertEquals(2,d.range(t.plusDays(1),t.plusDays(1)).size());
  Assert.assertEquals(1,engine.used(YearMonth.from(t),true));Assert.assertEquals(1,engine.used(YearMonth.from(t),false));
  System.out.println("Moved "+count+" including future rounds");s.home();shot(s,"afterHome49");s.holidays();popup48(s,630,"used49");named(dialogBody48(),"닫기").performClick();
  s.thisWeek();s.board();shot(s,"afterWeek49");
  LocalDate next=t.plusDays(1);
  named(s.frame,"다음 복습    "+s.ds(next)+"("+("일월화수목금토".charAt(next.getDayOfWeek().getValue()%7))+")    2건 보기").performClick();
  Assert.assertEquals(next,s.selected);Assert.assertEquals(0,s.end);shot(s,"next49");
  s.thisWeek();s.pickKey="";s.board();layout47(s);Assert.assertEquals(t,s.selected);
  ((View)named(s.frame,"재무 13–16강").getParent().getParent()).performClick();layout47(s);
  Assert.assertEquals(next,s.selected);Assert.assertEquals(7,s.chosen.day());Assert.assertEquals(0L,s.end);
  Assert.assertEquals(count,engine.apply(leave,true));Assert.assertEquals(2,d.range(t,t).size());
  Assert.assertEquals(0,engine.used(YearMonth.from(t),false));
  var sick=engine.plan(t,t,2,t.atTime(14,0));engine.apply(sick,false);
  Assert.assertEquals(0,engine.used(YearMonth.from(t),false));Assert.assertTrue(d.holiday(t));engine.apply(sick,true);
  var future=engine.plan(t.plusDays(2),t.plusDays(3),0,t.atTime(9,0));engine.apply(future,false);
  Assert.assertEquals(2,d.range(t,t).size());Assert.assertTrue(d.holiday(t.plusDays(2)));
  Assert.assertTrue(d.range(t.plusDays(2),t.plusDays(3)).isEmpty());s.home();shot(s,"reservation49");
  engine.apply(future,true);c.pause().stop().destroy();
 }
 @Test public void sleepingDay()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible().windowFocusChanged(true);
  s.prefs.edit().putBoolean("autoEnabled",false).apply();
  Assert.assertNull(s.beacon.moon);LocalDate today=s.today();
  Continuity engine=new Continuity(s.data);var v=engine.plan(today,today,1,today.atTime(10,0));engine.apply(v,false);
  s.home();layout47(s);named(s.frame,"오늘은 푹 쉬어요");
  Assert.assertNull(s.agenda);Assert.assertNull(s.clock);Assert.assertNotNull(s.beacon.moon);
  var active=Moonlight.class.getDeclaredField("active");active.setAccessible(true);
  Moonlight waves=s.beacon.moon;
  Assert.assertTrue(s.hasWindowFocus());
  Assert.assertTrue(active.getBoolean(waves));
  c.windowFocusChanged(false);Assert.assertFalse(active.getBoolean(waves));
  c.windowFocusChanged(true);Assert.assertTrue(active.getBoolean(waves));
  var power=Shadows.shadowOf(s.getSystemService(android.os.PowerManager.class));
  power.setIsPowerSaveMode(true);s.sync();Assert.assertFalse(active.getBoolean(waves));
  power.setIsPowerSaveMode(false);s.sync();Assert.assertTrue(active.getBoolean(waves));
  edit48(s.frame).setText("오늘은 쉬는 날");
  named(s.frame,"집중 타이머 열기").performClick();layout47(s);
  Assert.assertFalse(active.getBoolean(waves));Assert.assertEquals(0,s.end);Assert.assertNull(s.agenda);
  Assert.assertEquals("오늘은 쉬는 날",edit48(s.frame).getText().toString());
  named(s.frame,"휴가 화면으로").performClick();layout47(s);Assert.assertNull(s.clock);
  named(s.frame,"집중 타이머 열기").performClick();s.onBackPressed();layout47(s);
  named(s.frame,"집중 타이머 열기").performClick();layout47(s);
  named(s.frame,"복습·자습").performClick();layout47(s);named(s.frame,"복습 시작").performClick();
  named(dialogBody48(),"취소").performClick();Assert.assertEquals(0L,s.end);
  named(s.frame,"복습 시작").performClick();named(dialogBody48(),"자습 시작").performClick();layout47(s);
  long due=s.end;Assert.assertTrue(due>0);Assert.assertFalse(active.getBoolean(s.beacon.moon));
  s.board();s.home();layout47(s);named(s.frame,"집중 종료");Assert.assertEquals(due,s.end);
  s.stop(false);s.home();layout47(s);named(s.frame,"오늘은 푹 쉬어요");
  Assert.assertTrue(s.data.holiday(today));engine.apply(v,true);s.homeDate=today.minusDays(1);
  s.handler.removeCallbacks(s.tick);s.tick.run();layout47(s);
  Assert.assertNull(s.beacon.moon);Assert.assertNotNull(s.agenda);Assert.assertNotNull(s.clock);
  c.pause().stop().destroy();
 }
 @Test @Config(qualifiers="w700dp-h876dp-land-xhdpi") public void smallRest()throws Exception{
  var c=Robolectric.buildActivity(Study.class);Study s=c.get();
  s.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  c.create().start().resume().visible();s.prefs.edit().putBoolean("autoEnabled",false).apply();
  LocalDate t=s.today();Continuity e=new Continuity(s.data);e.apply(e.plan(t,t,2,t.atTime(9,0)),false);
  s.changeTheme();s.home();layout47(s);Assert.assertNotNull(s.beacon.moon);
  legible(s,named(s.frame,"집중 타이머 열기"));named(s.frame,"집중 타이머 열기").performClick();layout47(s);
  legible(s,named(s.frame,"휴가 화면으로"));Assert.assertEquals(0L,s.end);s.onBackPressed();layout47(s);
  named(s.frame,"수면 기록");named(s.frame,"일기 보기");c.pause().stop().destroy();
 }
 static Bitmap moment(Scene scene,long t){
  Bitmap b=Bitmap.createBitmap(554,300,Bitmap.Config.ARGB_8888);
  Canvas c=new Canvas(b);c.translate(-610,-720);c.drawBitmap(scene.image,0,0,null);scene.moon.render(c,t);return b;
 }
 static int changes(Bitmap a,Bitmap b,int x,int y,int w,int h){
  int n=0;for(int i=x;i<x+w;i++)for(int j=y;j<y+h;j++)if(a.getPixel(i-610,j-720)!=b.getPixel(i-610,j-720))n++;return n;
 }
 @Test public void independentMotion(){
  Scene scene=new Scene(RuntimeEnvironment.getApplication(),"homeLeave");
  if(scene.image==null){
   try{RuntimeEnvironment.getApplication().getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());}
   catch(IOException x){throw new AssertionError(x);}
   scene=new Scene(RuntimeEnvironment.getApplication(),"homeLeave");
  }
  Assert.assertNotNull(scene.moon);Bitmap a=moment(scene,0),b=moment(scene,1340);
  Assert.assertTrue(changes(a,b,980,821,130,90)>80);
  Assert.assertTrue(changes(a,b,703,864,107,68)>80);
  Assert.assertTrue(changes(a,b,675,740,140,115)>75);
  Assert.assertEquals(0,changes(a,b,816,907,90,57));
  Assert.assertEquals(0,changes(a,b,960,949,111,45));
  Assert.assertTrue(changes(a,moment(scene,2260),901,788,49,34)>20);
  Assert.assertTrue(changes(a,moment(scene,7210),814,855,43,39)>20);
  Assert.assertEquals(0,changes(a,b,901,788,49,34));
  Assert.assertEquals(0,changes(a,b,833,855,22,31));
 }
}

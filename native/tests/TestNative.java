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
  p.locked=true;input(p,0,1,400,350,1);input(p,2,1,100,100,1);input(p,1,1,100,100,1);Assert.assertEquals(0,turned[0]);Assert.assertEquals(0f,p.cy,.01f);
  input(p,261,1,400,350,2);input(p,2,1,400,200,2);input(p,262,1,400,200,2);Assert.assertEquals(-150f,p.cy,.01f);
  input(p,261,1,400,350,2);input(p,2,1,200,350,2);input(p,262,1,200,350,2);Assert.assertEquals(1,turned[0]);
 }
 void shot(Study s,String id)throws Exception{
  View v=s.frame;int w=2800,h=1752;
  v.measure(View.MeasureSpec.makeMeasureSpec(w,1073741824),View.MeasureSpec.makeMeasureSpec(h,1073741824));
  v.layout(0,0,w,h);
  Bitmap b=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
  v.draw(new Canvas(b));try(FileOutputStream f=new FileOutputStream("/tmp/"+id+".png")){b.compress(Bitmap.CompressFormat.PNG,100,f);}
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
  s.home();shot(s,"orbit-home");s.report();shot(s,"growth");s.recovery();shot(s,"recover");s.settings();shot(s,"setup");java.util.ArrayList<View> found=new java.util.ArrayList<>();
  s.frame.findViewsWithText(found,"학습 기록 JSON 내보내기",View.FIND_VIEWS_WITH_TEXT);
  Assert.assertEquals(1,found.size());Assert.assertTrue(found.get(0).getHeight()>=90);
  s.rangeDays=14;s.recovery();shot(s,"fourteen");s.rangeDays=4;s.recovery();shot(s,"four");
  s.month=LocalDate.of(2026,12,1);s.home();shot(s,"december");s.month=LocalDate.of(2026,8,1);s.home();shot(s,"sixweeks");s.month=t.withDayOfMonth(1);s.board();shot(s,"orbit-week");s.shelf();shot(s,"orbit-shelf");Study.Work work=s.busy("재무 패턴 연결");s.update(work,"1 / 3   PDF 저장 중","64 MB / 100 MB",64);Assert.assertEquals(64,work.progress.getProgress());s.finishWork(work,()->{});Assert.assertNull(s.work);
  s.sub="원가";s.kind="review";Data.Round active=d.range(t,t).get(0);s.startFocus(active.key());s.start-=120000;s.stop(false);Assert.assertTrue(active.at(active.day(),false).getJSONObject("timer").getLong("spent")>=120000);s.home();
  File book=s.pdf("financeP");
  java.nio.file.Files.copy(java.nio.file.Path.of("../native/tests/fixture.pdf"),book.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);
  // Robolectric API 34 has no working platform pdfium. Exercise the cache path using a pre-rendered page.
  Bitmap bmp=BitmapFactory.decodeFile("../native/tests/fixture.png");Assert.assertEquals(800,bmp.getWidth());s.cache.put("financeP:1",bmp);
  s.prefs.edit().putInt("financePcount",2).apply();s.readBook("financeP");Assert.assertEquals(1,s.page);Assert.assertTrue(s.paper.permanent);shot(s,"reader36");s.question();Assert.assertTrue(org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().isShowing());org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog().dismiss();s.home();
  s.startFocus("");long first=s.end;s.startFocus("");Assert.assertEquals(first,s.end);s.stop(false);Assert.assertEquals(0L,s.end);testInk(s);s.home();
  for(Runnable op:new Runnable[]{s::rules,s::holidays,()->s.manage(0),()->s.manage(2),()->s.reviewLog(active),()->s.editLife(t),()->s.normalForm("세법"),()->s.manualDay(t),s::pc,s::thought,()->s.lifeForm(1),s::redistribute,()->s.courseActions(active)}){
    op.run();var dlg=org.robolectric.shadows.ShadowAlertDialog.getLatestAlertDialog();
    Assert.assertTrue(dlg.isShowing());dlg.dismiss();
  }
  s.save();int count=d.range(t,t).size();c.pause().stop().destroy();
  var again=Robolectric.buildActivity(Study.class);
  Study reopened=again.get();reopened.getAssets().addAssetPath(new File("../native/build/HumanOS.apk").getCanonicalPath());
  again.create().start().resume().visible();
  Assert.assertEquals(count,reopened.data.range(t,t).size());
  again.pause().stop().destroy();
 }
}

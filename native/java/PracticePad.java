package kr.humanos.study.orbit36;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import static kr.humanos.study.orbit36.Study.*;

// Identity follows the review item, even when the left pane opens a different
// page or book. Use a stable, filename-safe identifier independent of order.
final class PracticePad {
 final Study host;
 final LinearLayout pane,toolbar;
 final Paper pad;
 final TextView pen,high,eraser,clear,undo,redo;
 final Bitmap grid;
 final File sheet;
 java.util.ArrayList<Paper.Stroke> lastCleared;
 float oldX,oldY,oldZoom;
 void restore(){
  boolean afterClear=lastCleared!=null&&pad.undo.peekLast()==lastCleared;
  pad.undo(false);
  if(afterClear){pad.cx=oldX;pad.cy=oldY;pad.zoom=oldZoom;pad.invalidate();}
 }
 static File sheet(Study s, Data.Round round, Data.Q q){
  String id=round.key()+"/"+Continuation.point(q,round);
  String safe=UUID.nameUUIDFromBytes(id.getBytes(StandardCharsets.UTF_8)).toString().replace("-","");
  return s.file("ink-pad-"+s.bookKey(round.sub(),q.obj())+"-"+q.page+"-"+safe);
 }
 PracticePad(Study s,LinearLayout parent){
  host=s;
  Data.Q item=s.queue.get(s.idx);
  sheet=sheet(s,s.review,item);
  pane=s.fill(parent,s.line(V),1);pane.setPadding(s.dp(2),0,0,0);
  pane.setBackgroundColor(0xff101316);
  pad=new Paper(s,d->{});
  toolbar=s.fill(s.toolStrip,s.line(H),1);toolbar.setBackgroundColor(0xff222429);
  toolbar.setPadding(s.dp(8),s.dp(5),s.dp(5),s.dp(5));
  int width=s.getResources().getConfiguration().screenWidthDp;
  if(width>=1140){
   TextView title=s.fill(toolbar,s.text("연습장   ·   "+item.text(),15,s.white,true),1);
   title.setSingleLine();title.setEllipsize(android.text.TextUtils.TruncateAt.END);s.pad(title,9,0);
   title.setContentDescription("연습장 · 패턴 "+item.n+" · "+item.text());
  }
  LinearLayout tools;
  if(width<1140){
   HorizontalScrollView scroll=s.fill(toolbar,new HorizontalScrollView(s),1);
   tools=s.line(H);scroll.addView(tools);
  }else tools=s.add(toolbar,s.line(H),W,W);
  pen=icon(tools,0,"연습장 펜",()->pad.tool=0);
  high=icon(tools,1,"연습장 형광펜",()->pad.tool=1);
  eraser=icon(tools,2,"연습장 지우개",()->pad.tool=3);
  undo=icon(tools,4,"연습장 실행 취소",this::restore);
  redo=icon(tools,5,"연습장 다시 실행",()->pad.undo(true));
  if(width>=1200)s.separator(toolbar);
  clear=s.button(toolbar,width<920?"비우기":width<1140?"전체 지우기":"연습장 비우기",0,this::empty);
  clear.setTextColor(s.lav);clear.setContentDescription("연습장 비우기");
  clear.setTooltipText("지금 푸는 문항의 연습장만 비우기");
  s.pad(clear,9,5);clear.setMinWidth(s.dp(48));
  if(width>=1060)s.symbol(clear,8,s.lav);
  TextView close=s.button(toolbar,"닫기",0,s::togglePad);
  close.setContentDescription("연습장 닫기");s.pad(close,10,4);close.setMinWidth(s.dp(48));
  grid=Bitmap.createBitmap(800,1280,Bitmap.Config.RGB_565);
  Canvas c=new Canvas(grid);c.drawColor(0xfffcfaf6);
  Paint p=new Paint(3);p.setStrokeWidth(1);
  for(int n=0;n<1280;n+=25){
   p.setColor(n%125==0?0xffdae0e3:0xffececea);
   c.drawLine(0,n,800,n,p);if(n<800)c.drawLine(n,0,n,1280,p);
  }
  s.fill(pane,pad,1);
  pad.setContentDescription("패턴 "+item.n+" "+item.text()+" 계산 공간");
  pad.bind(grid,sheet);pad.permanent=false;style();
 }
 TextView icon(LinearLayout box,int id,String name,Runnable task){
  TextView t=host.button(box,"",0,()->{task.run();style();});
  t.setTooltipText(name);t.setContentDescription(name);host.pad(t,8,4);
  t.setMinWidth(host.dp(48));host.symbol(t,id,host.white);return t;
 }
 void style(){
  for(TextView t:new TextView[]{pen,high,eraser}){
   boolean selected=t==(pad.tool==0?pen:pad.tool==1?high:eraser);
   t.setSelected(selected);t.setBackground(host.shape(selected?0xff304462:0,7));
  }
 }
 void empty(){
  if(!sheet.equals(pad.file)||pad.stylus){host.toast("펜을 떼고 다시 시도해 주세요.");return;}
  if(!pad.lines.isEmpty()){
   pad.checkpoint();lastCleared=pad.undo.peekLast();
   oldX=pad.cx;oldY=pad.cy;oldZoom=pad.zoom;
   pad.lines.clear();pad.save();
   pad.announceForAccessibility("연습장을 비웠어요. 실행 취소로 되돌릴 수 있어요.");
  }
  // A blank pad should start at its top, even after scrolling on a long calculation.
  pad.cx=pad.cy=0;pad.zoom=1;pad.invalidate();
 }
}

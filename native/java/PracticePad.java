package kr.humanos.study.orbit36;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import static kr.humanos.study.orbit36.Study.*;

// The second surface has its own history, pen and file. Binding follows the
// successfully displayed textbook page, never an in-flight PDF request.
final class PracticePad {
 final Study host;
 final LinearLayout pane;
 final Paper pad;
 final TextView title,pen,eraser;
 final Bitmap grid;
 PracticePad(Study s, LinearLayout parent){
  host=s;
  pane=s.fill(parent,s.line(V),1);
  pane.setPadding(s.dp(3),0,0,0);pane.setBackgroundColor(0xff101316);
  pad=new Paper(s,d->{});
  LinearLayout top=s.rail(pane);top.setBackgroundColor(0xff222429);
  title=s.add(top,s.text("연습장",15,s.mut,true),W,48);s.pad(title,10,0);
  pen=icon(top,0,"연습장 펜",()->pad.tool=0);
  eraser=icon(top,2,"연습장 지우개",()->pad.tool=3);
  icon(top,4,"연습장 실행 취소",()->pad.undo(false));
  icon(top,5,"연습장 다시 실행",()->pad.undo(true));
  icon(top,8,"연습장 지우기",()->s.ask("이 쪽 연습장을 비울까요?","교재에 쓴 필기는 유지돼요.","비우기",pad::wipe));
  s.button(top,"닫기",0,()->s.togglePad());
  grid=Bitmap.createBitmap(800,1280,Bitmap.Config.RGB_565);
  Canvas c=new Canvas(grid);c.drawColor(0xfffaf9f5);
  Paint p=new Paint(3);p.setStrokeWidth(1);
  for(int n=0;n<1280;n+=25){
   p.setColor(n%125==0?0xffd6dce0:0xffe8e8e6);
   c.drawLine(0,n,800,n,p);if(n<800)c.drawLine(n,0,n,1280,p);
  }
  s.fill(pane,pad,1);style();
 }
 TextView icon(LinearLayout box,int id,String name,Runnable task){
  TextView t=host.button(box,"",0,()->{task.run();style();});
  t.setContentDescription(name);host.pad(t,8,4);host.symbol(t,id,host.white);return t;
 }
 void style(){
  pen.setBackground(host.shape(pad.tool==0?0xff304462:0,8));
  eraser.setBackground(host.shape(pad.tool==3?0xff304462:0,8));
 }
 void bind(String key,int page){
  java.io.File next=host.file("ink-pad-"+key+"-"+page);
  if(next.equals(pad.file))return;
  title.setText("연습장  ·  "+page+"쪽");pad.bind(grid,next);pad.permanent=false;
 }
}

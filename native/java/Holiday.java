package kr.humanos.study.orbit36;

import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.widget.*;
import android.view.*;
import static kr.humanos.study.orbit36.Study.*;

final class Holiday {
 private Holiday(){}
 private static final class Icon extends Drawable {
  final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
  final boolean timer;
  Icon(Study s,boolean timer){
   this.timer=timer;p.setColor(timer?0xffe7f3ff:0xffffd2a5);p.setStyle(Paint.Style.STROKE);
   p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(1.65f);
   setBounds(0,0,s.dp(timer?21:28),s.dp(timer?21:28));
  }
  public void draw(Canvas c){
   c.save();c.scale(getBounds().width()/24f,getBounds().height()/24f);
   if(timer){
    c.drawCircle(12,14,8.1f,p);c.drawLine(9.6f,1.5f,14.4f,1.5f,p);c.drawLine(12,14,14.6f,10,p);c.drawLine(18,8,20,5.5f,p);
   }else{
    Path a=new Path();a.moveTo(2,18);a.quadTo(5,15.5f,8,18);a.quadTo(11,20.5f,14,18);a.quadTo(17,15.5f,21,18);c.drawPath(a,p);
    Path m=new Path();m.moveTo(10,2.8f);m.cubicTo(3.5f,6.4f,7.5f,16,14.5f,13.3f);
    m.quadTo(17.5f,12,18.2f,9.7f);m.cubicTo(13.5f,11.2f,9.2f,8.4f,10,2.8f);c.drawPath(m,p);
   }
   c.restore();
  }
  public void setAlpha(int a){p.setAlpha(a);}
  public void setColorFilter(ColorFilter f){p.setColorFilter(f);}
  public int getOpacity(){return PixelFormat.TRANSLUCENT;}
 }
 static void front(Study s,LinearLayout left,int height){
  int width=s.getResources().getConfiguration().screenWidthDp;
  int pad=s.compact?26:width<1170?40:60;
  s.pad(left,pad,0);s.gap(left,(int)(height*.28f));
  TextView tag=s.add(left,s.text("휴가 중",19,0xffffd2a5,true),W,W);
  tag.setCompoundDrawables(new Icon(s,false),null,null,null);tag.setCompoundDrawablePadding(s.dp(10));
  s.gap(left,14);
  TextView headline=s.add(left,s.text("오늘은 푹 쉬어요",s.compact?32:width<1170?39:46,0xfffcf6ee,true),W,W);
  headline.setLetterSpacing(-.038f);
  s.grow(left);
  TextView open=s.add(left,s.btn("집중 타이머 열기",0,()->{s.leavePanel=s.today();s.home();}),W,W);
  open.setMinHeight(s.dp(54));open.setTextColor(0xffeef4ff);open.setTextSize(s.compact?16:18);
  GradientDrawable bg=s.shape(0x442f4058,15);bg.setStroke(s.dp(1),0x67899cbd);
  open.setBackground(bg);s.pad(open,s.compact?12:20,8);
  open.setCompoundDrawables(new Icon(s,true),null,null,null);open.setCompoundDrawablePadding(s.dp(12));
  s.gap(left,(int)(height*(s.compact&&width<520?.04f:.15f)));
 }
 static void back(Study s,LinearLayout left){
  TextView back=s.add(left,s.btn("휴가 화면으로",0,s::closeLeavePanel),W,W);
  back.setTextColor(0xffffd2a5);back.setTextSize(17);
  back.setCompoundDrawables(new Icon(s,false),null,null,null);back.setCompoundDrawablePadding(s.dp(9));
 }
}

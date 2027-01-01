package kr.humanos.study.orbit36;
import android.graphics.*;
import android.view.*;
import java.time.*;
import org.json.*;
import java.util.Locale;
import static kr.humanos.study.orbit36.Data.*;

final class Trend extends View {
 final Study s; final LocalDate start; final int count;
 final int[] a,b;final boolean[] used,variable;
 final boolean recovery;final Paint p=new Paint(3);
 final float unit;int step=60;
 Trend(Study host, LocalDate first,int n,boolean rest){
  super(host);s=host;unit=getResources().getDisplayMetrics().density;start=first;count=n;recovery=rest;
  a=new int[n];b=new int[n];used=new boolean[n];variable=new boolean[n];
  JSONObject support=s.data.root.optJSONObject("recoverySupport");
  StringBuilder desc=new StringBuilder();
  int peak=0;
  for(int i=0;i<n;i++){
   LocalDate d=first.plusDays(i);boolean has=s.data.pomo.optJSONObject(d.toString())!=null;
   a[i]=has?(rest?s.data.total(d):s.data.minutes(d,"lecture")):-1;
   b[i]=rest?-1:s.data.minutes(d,"review");
   if(rest&&support!=null)for(JSONObject row:list(support.optJSONArray("dailyComparison")))if(d.toString().equals(row.optString("date"))){
    b[i]=row.optInt("estimatedWithoutRecoveryMinutes",-1);used[i]=row.optBoolean("afterRecoveryUse");variable[i]="variable".equals(row.optString("kind"));
   }
   peak=Math.max(peak,rest?Math.max(a[i],b[i]):a[i]+b[i]);
   desc.append(s.ds(d)).append(a[i]<0?" 미기록":s.hm(rest?a[i]:a[i]+b[i])).append(rest&&b[i]>=0?" 가정 "+s.hm(b[i]):"").append("  ");
  }
  step=Math.max(1,(peak+239)/240)*60;
  setContentDescription(desc);setClickable(true);
 }
 String time(int m){return m/60+":"+Data.pad(m%60);}
 void label(Canvas c,String str,float x,float y,int color,float z){
  p.setColor(color);p.setTextSize(z);p.setTextAlign(Paint.Align.CENTER);p.setTypeface(s.faceFont);c.drawText(str,x,y,p);
 }
 float dx,base,scale;
 float center(int i){return 52+(i+.5f)*dx;}
 float y(int v){return base-v*scale;}
 protected void onDraw(Canvas c){
  super.onDraw(c);c.save();c.scale(unit,unit);float w=getWidth()/unit,h=getHeight()/unit;
  base=h-48;scale=(base-32)/(step*4);dx=(w-60)/count;
  for(int i=0;i<=4;i++){
   float y=y(i*step);p.setColor(s.soft);p.setStrokeWidth(1);c.drawLine(52,y,w-6,y,p);label(c,i*step/60+"h",21,y+5,s.mut,14);
  }
  for(int i=0;i<count;i++){
   float x=center(i);LocalDate d=start.plusDays(i);float bw=Math.min(36,dx*.28f);
   int col=d.equals(s.today())?s.lav:s.mut;
   label(c,d.getMonthValue()+"/"+d.getDayOfMonth(),x,base+20,col,14);
   label(c,variable[i]?"변수":d.getDayOfWeek().getDisplayName(java.time.format.TextStyle.SHORT,Locale.KOREAN),x,base+39,variable[i]?s.sun:col,13);
   if(!recovery&&a[i]>=0){
    if(b[i]>0){p.setColor(s.light()?0xff6958a9:0xffb9abfb);c.drawRoundRect(x-bw,y(b[i]),x+bw,base,5,5,p);}
    if(a[i]>0){p.setColor(s.lav);c.drawRoundRect(x-bw,y(a[i]+b[i]),x+bw,y(b[i]),5,5,p);}
   }
  }
  if(recovery)for(int pass=0;pass<2;pass++){
   int[] series=pass==0?b:a;
   for(int i=0;i<count;i++)if(series[i]>=0){
    int color=pass==0?s.sun:used[i]?s.lav:s.mut;
    p.setColor(color);p.setStrokeWidth(pass==0?2:3);
    if(i>0&&series[i-1]>=0){
     if(pass==0)p.setPathEffect(new DashPathEffect(new float[]{6,5},0));
     c.drawLine(center(i-1),y(series[i-1]),center(i),y(series[i]),p);p.setPathEffect(null);
    }
    c.drawCircle(center(i),y(series[i]),pass==0?3:5,p);
   }
  }
  for(int i=0;i<count;i++){
   int m=recovery?a[i]:a[i]+b[i];float x=center(i);
   if(a[i]<0){label(c,start.plusDays(i).isAfter(s.today())?"—":"미기록",x,base-13,s.mut,13);continue;}
   float pos=y(m)-12;
   p.setColor(recovery?s.card:s.bg);c.drawRoundRect(x-23,pos-15,x+23,pos+4,4,4,p);
   label(c,time(m),x,pos,s.white,15);
  }
  c.restore();
 }
 float down;
 public boolean onTouchEvent(MotionEvent e){
  if(e.getActionMasked()==0)down=e.getX();
  if(e.getActionMasked()==1&&Math.abs(e.getX()-down)<12*unit&&dx>0){
   int i=(int)((e.getX()/unit-52)/dx);if(i>=0&&i<count){
    LocalDate d=start.plusDays(i);
    if(!d.isAfter(s.today())){
     if(recovery)s.ask(s.ds(d)+(variable[i]?"   ·   변수일":""),"실제 공부   "+(a[i]<0?"미기록":s.hm(a[i]))+"\n미사용 가정   "+(b[i]<0?"추정 없음":s.hm(b[i]))+"\n\n점선은 설정에 따른 가정이며 실제 효과를 뜻하지 않아요.","날짜 기록",()->s.showDay(d));
     else s.showDay(d);
    }
   }
  }
  return true;
 }
}

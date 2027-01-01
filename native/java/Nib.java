package kr.humanos.study.orbit36;
import android.graphics.*;
import android.graphics.drawable.Drawable;
final class Nib extends Drawable {
 final int id,color;final Paint p=new Paint(3);
 Nib(int i,int ink,int size){id=i;color=ink;setBounds(0,0,size,size);}
 public int getOpacity(){return PixelFormat.TRANSLUCENT;}
 public void setAlpha(int a){p.setAlpha(a);}
 public void setColorFilter(ColorFilter f){p.setColorFilter(f);}
 void path(Canvas c,float... a){Path z=new Path();z.moveTo(a[0],a[1]);for(int j=2;j<a.length;j+=2)z.lineTo(a[j],a[j+1]);c.drawPath(z,p);}
 public void draw(Canvas c){
  c.save();c.translate(getBounds().left,getBounds().top);float r=getBounds().width()/24f;c.scale(r,r);
  p.setColor(color);p.setStrokeWidth(1.65f);p.setStyle(Paint.Style.STROKE);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeCap(Paint.Cap.ROUND);
  switch(id){
   case 0:path(c,3,21,5,14,16,3,21,8,10,19,3,21);path(c,5,14,10,19);path(c,14,5,19,10);break;
   case 1:path(c,3,17,6,14,6,12,16,2,22,8,12,18,10,18,8,20,3,17);path(c,6,12,12,18);path(c,2,22,20,22);break;
   case 2:path(c,3,14,14,3,22,11,12,21,10,21,3,14);path(c,8,9,16,17);path(c,9,21,22,21);break;
   case 3:c.drawRoundRect(2,6,22,18,1,1,p);path(c,6,6,6,18);path(c,18,6,18,18);break;
   case 4:case 5:if(id==5){c.translate(24,0);c.scale(-1,1);}path(c,8,4,2,10,8,16);Path z=new Path();z.moveTo(2,10);z.cubicTo(14,10,20,8,21,19);c.drawPath(z,p);break;
   case 6:case 7:c.drawRoundRect(5,10,19,21,2,2,p);c.drawArc(8,3,16,11,180,180,false,p);path(c,8,7,8,10);if(id==6)path(c,16,7,16,10);path(c,12,14,12,17);break;
   case 8:path(c,3,6,21,6);path(c,6,6,7,21,17,21,18,6);path(c,9,6,9,3,15,3,15,6);path(c,10,10,10,17);path(c,14,10,14,17);break;
   case 9:case 10:for(int i=0;i<4;i++){if(id==9)path(c,3,9,3,3,9,3);else path(c,3,9,9,9,9,3);c.rotate(90,12,12);}break;
   case 11:for(int i=5;i<22;i+=7)c.drawCircle(i,12,1,p);break;
   case 14:path(c,3,5,8,4,12,6,16,4,21,5,21,20,16,19,12,21,8,19,3,20,3,5);path(c,12,6,12,20);break;
   case 15:Path moon=new Path();moon.moveTo(10,3);moon.cubicTo(0,5,1,21,12,21);moon.cubicTo(17,21,20,18,21,14);moon.cubicTo(14,17,7,10,10,3);c.drawPath(moon,p);path(c,17,3,17,8);path(c,14.5f,5.5f,19.5f,5.5f);break;
   case 16:path(c,5,12,10,17,20,6);break;
   default:p.setStyle(Paint.Style.FILL);c.drawCircle(12,12,8,p);p.setColor(0xffc8cbd1);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.7f);c.drawCircle(12,12,8,p);if(id==13){p.setColor(Color.WHITE);p.setStrokeWidth(1.6f);c.drawCircle(12,12,10.6f,p);}
  }c.restore();
 }
}

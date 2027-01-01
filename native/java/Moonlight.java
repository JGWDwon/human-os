package kr.humanos.study.orbit36;

import android.graphics.*;
import android.os.SystemClock;
import android.graphics.drawable.Drawable;

/** Art coordinates for homeLeave (1254 x 1254). Move the thorax behind
 * the sleeping face and planted paws. Each ear swivels on its own hinge. */
final class Moonlight implements Runnable {
 private final Drawable owner;
 private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
 private final Path orange=new Path(), grey=new Path(), rim=new Path(),shell=new Path(),inside=new Path();
 private final Path crestO=new Path(),crestG=new Path();
 private final Matrix placement=new Matrix();
 private final BitmapShader fur;
 private final Shader flankO,flankG;
 private boolean active;
 private long began=SystemClock.uptimeMillis(),held;
 Moonlight(Drawable owner,Bitmap art){
  this.owner=owner;
  fur=new BitmapShader(art,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
  // A fixed occlusion mask keeps the cheek and the feet anchored.
  // Taper the movement through the ribs before it reaches the tail.
  flankO=blend(861,916);flankG=blend(892,937);
  orange.moveTo(961,815);orange.lineTo(1124,815);orange.lineTo(1124,918);
  orange.lineTo(984,918);orange.lineTo(984,856);
  orange.quadTo(980,836,961,815);orange.close();
  grey.moveTo(689,856);grey.lineTo(827,856);grey.lineTo(816,883);
  grey.quadTo(795,913,801,942);grey.lineTo(689,942);grey.close();
  // Each pinna has a fixed root, a flexible tip and an inner fold.
  // Only the area behind the free part of the ears needs a clean plate.
  crestO.moveTo(900,819);crestO.lineTo(900,786);crestO.lineTo(951,786);
  crestO.lineTo(951,819);crestO.quadTo(923,810,900,819);crestO.close();
  crestG.moveTo(816,880);crestG.cubicTo(828,853,843,844,854,878);
  crestG.lineTo(855,880);crestG.quadTo(836,872,816,880);crestG.close();
 }
 void animate(boolean enabled){
  if(enabled==active)return;
  active=enabled;
  if(enabled){began=SystemClock.uptimeMillis()-held;owner.invalidateSelf();}
  else {held=SystemClock.uptimeMillis()-began;owner.unscheduleSelf(this);}
 }
 public void run(){if(active)owner.invalidateSelf();}
 void draw(Canvas canvas){
  long now=SystemClock.uptimeMillis(),t=active?now-began:held;
  render(canvas,t);
  if(active){
   owner.unscheduleSelf(this);
   boolean twitch=Math.abs(t%13700-2420)<360||Math.abs(t%19100-7370)<360;
   owner.scheduleSelf(this,now+(twitch?26:50));
  }
 }
 private static float ease(float p){return p*p*(3-2*p);}
 // A short inhale, slower release and stillness between breaths.
 static float breath(double t){
  double phase=t-Math.floor(t);
  return phase<.37?ease((float)(phase/.37)):phase<.93?1-ease((float)((phase-.37)/.56)):0;
 }
 static float flick(long t){
  if(t<0||t>=570)return 0;
  if(t<110)return ease(t/110f);
  if(t<315)return 1-1.14f*ease((t-110)/205f);
  return -.14f*(1-ease((t-315)/255f));
 }
 private void layer(Canvas c,Path mask,float dx,float dy){
  placement.setTranslate(dx,dy);fur.setLocalMatrix(placement);ink.setShader(fur);
  c.drawPath(mask,ink);
 }
 private Shader blend(int top,int bottom){
  Shader falloff=new LinearGradient(0,top,0,bottom,0xffffffff,0x00ffffff,Shader.TileMode.CLAMP);
  Shader edge=new LinearGradient(top==861?975:818,0,top==861?992:806,0,0x00ffffff,0xffffffff,Shader.TileMode.CLAMP);
  Shader mask=new ComposeShader(edge,falloff,PorterDuff.Mode.DST_IN);
  return new ComposeShader(fur,mask,PorterDuff.Mode.DST_IN);
 }
 private void shoulder(Canvas c,Path mask,float lift,float pivotX,float pivotY,float sign){
  placement.setRotate(sign*lift*.19f,pivotX,pivotY);
  placement.postTranslate(-sign*lift*.11f,-lift*.81f);
  fur.setLocalMatrix(placement);ink.setShader(mask==orange?flankO:flankG);c.drawPath(mask,ink);
 }
 private void ear(Canvas c,boolean ginger,float amount){
  if(ginger)layer(c,crestO,-128,87);else layer(c,crestG,63,12);
  ink.setShader(null);rim.rewind();shell.rewind();inside.rewind();
  float dx=(ginger?8:-6)*amount,dy=amount*amount*2.4f;
  if(ginger){
   rim.moveTo(901,821);rim.cubicTo(902,810,905+dx,789+dy,916+dx,789+dy);
   rim.cubicTo(925+dx,789+dy,944,809,949,821);
   shell.moveTo(904,824);shell.cubicTo(905,810,907+dx,792+dy,916+dx,792+dy);
   shell.cubicTo(925+dx,792+dy,941,811,947,823);
   inside.moveTo(912,821);inside.quadTo(912+dx,799+dy,918+dx,799+dy);
   inside.quadTo(926+dx,800+dy,937,820);inside.quadTo(923,816,912,821);
  }else{
   rim.moveTo(814,897);rim.cubicTo(818,882,829+dx,858+dy,838+dx,858+dy);
   rim.cubicTo(846+dx,858+dy,855,876,859,889);
   shell.moveTo(816,899);shell.cubicTo(820,882,831+dx,861+dy,838+dx,861+dy);
   shell.cubicTo(845+dx,861+dy,854,881,858,890);
   inside.moveTo(825,892);inside.quadTo(832+dx,868+dy,838+dx,866+dy);
   inside.quadTo(844+dx,869+dy,849,887);inside.quadTo(834,887,825,892);
  }
  ink.setColor(ginger?0xffffca6f:0xffecb674);c.drawPath(rim,ink);
  ink.setColor(ginger?0xffda873e:0xff454e67);c.drawPath(shell,ink);
  ink.setColor(ginger?0xffc96843:0xffba7663);c.drawPath(inside,ink);
 }
 void render(Canvas c,long ms){
  double t=ms/1000d;
  ink.setColor(0xffffffff);
  float a=breath(t/3.74+.035*Math.sin(.9*t));
  float b=breath(t/3.19+.33+.032*Math.sin(1.27*t));
  shoulder(c,orange,a*6.4f,1096,928,1);
  shoulder(c,grey,b*5.1f,707,942,-1);
  ear(c,true,flick(ms%13700-2150));
  ear(c,false,flick(ms%19100-7100));
  ink.setShader(null);
  // Reflections break up toward the near shore, staying on open water.
  for(int i=0;i<19;i++){
   double phase=t*(1.07+.13*(i%4))+i*2.47;
   float y=744+i*5.7f+(float)Math.sin(phase*.77)*.8f;
   float x=(float)(766+Math.sin(1.31*i)*13+Math.cos(phase*.84)*(4+i*.52));
   if(i>=11)x-=Math.max(0,y-805)*1.94f+23;
   float sparkle=(float)(.5+.5*Math.sin(phase));
   float length=(4+i%5*2.2f)*(1+sparkle);
   ink.setColor(i%3==0?0xffffe5ac:0xffffbf70);
   ink.setAlpha((int)((1f-i*.039f)*(26+167*sparkle*sparkle)));
   c.drawOval(x-length,y,x+length,y+1.55f+(i%3)*.48f,ink);
  }
 }
}

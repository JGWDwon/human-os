package kr.humanos.study.orbit36;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import java.io.*;
import java.util.Random;

final class Scene extends Drawable{
 static final android.util.LruCache<String,Bitmap> pool=new android.util.LruCache<String,Bitmap>(4);
 Moonlight moon;
 Bitmap image;Paint p=new Paint(3);int n,done;long seed;String name;
 Scene(Context context,String key){name=key;image=pool.get(key);
 if(image==null)try(InputStream in=context.getAssets().open(key+".webp")){
 image=BitmapFactory.decodeStream(in);if(image!=null)pool.put(key,image);
 }catch(IOException ignored){}
 if("homeLeave".equals(name)&&image!=null)moon=new Moonlight(this,image);
 }
 public void setAlpha(int a){p.setAlpha(a);}
 public void setColorFilter(ColorFilter f){p.setColorFilter(f);}
 public int getOpacity(){return PixelFormat.TRANSLUCENT;}
 public void draw(Canvas c){
 Rect b=getBounds();if(image==null||b.isEmpty())return;
 float w=b.width(),h=b.height();c.save();c.translate(b.left,b.top);
 if(!name.startsWith("home")&&!name.startsWith("bay")){Path clip=new Path();clip.addRoundRect(0,0,w,h,22,22,Path.Direction.CW);c.clipPath(clip);}
 float scale=Math.max(w/image.getWidth(),h/image.getHeight()),dw=image.getWidth()*scale,dh=image.getHeight()*scale;
 // Keep both sleepers on-screen when the app is in a narrow window.
 if(moon!=null&&w<h*.73f){dw=dh=w/.73f;}
 float x=(w-dw)*.75f,y=(h-dh)*(name.equals("rest")?.72f:name.startsWith("rise")?.38f:.5f);
 if(moon!=null){
  if(dh<h){c.drawColor(0xff101525);y=(h-dh)*.80f;}
  if(w>h*1.24f){
   dw=dh=1.24f*h;x=w-dw;y=(h-dh)*.80f;
   Shader sky=new BitmapShader(image,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
   Matrix transform=new Matrix();transform.setScale(dw/image.getWidth(),dh/image.getHeight());transform.postTranslate(x,y);
   sky.setLocalMatrix(transform);p.setShader(sky);c.drawRect(0,0,w,h,p);p.setShader(null);
  }
 }
 if(name.equals("rest") && w>h*2){
  scale=1.51f*h/image.getHeight();dw=image.getWidth()*scale;dh=image.getHeight()*scale;
  x=w-dw;y=-dh*.212f;
  Shader sky=new BitmapShader(image,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
  Matrix transform=new Matrix();transform.setScale(scale,scale);transform.postTranslate(x,y);
  sky.setLocalMatrix(transform);p.setShader(sky);c.drawRect(0,0,w,h,p);p.setShader(null);
 }
 p.setColor(Color.WHITE);c.drawBitmap(image,null,new RectF(x,y,x+dw,y+dh),p);
 if(moon!=null){
  c.save();c.translate(x,y);c.scale(dw/1254f,dh/1254f);moon.draw(c);c.restore();
 }
 p.setShader(new LinearGradient(0,0,w*.78f,0,0xdc10161c,0x0010161c,Shader.TileMode.CLAMP));c.drawRect(0,0,w,h,p);p.setShader(null);
 if(name.startsWith("home")){
   float fx=x+dw*.89f,fy=y+dh*.355f;
   float pulse=moon!=null?.28f:(float)(.5+.5*Math.sin(android.os.SystemClock.uptimeMillis()*.0016));
   p.setShader(new RadialGradient(fx,fy,dw*.06f,0x6bffcc71,0x00ffcc71,Shader.TileMode.CLAMP));p.setAlpha((int)(40+170*pulse));c.drawCircle(fx,fy,dw*.06f,p);p.setShader(null);p.setAlpha(255);
 }
 if(n>0){
 Random rand=new Random(seed);float px=0,py=0;int rows=(n+16)/17;
 for(int i=0;i<n;i++){
 float a=w*(.40f+.49f*(i%17+.5f)/Math.min(17,n-i/17*17)),z=h*(.08f+(.23f*(i/17+rand.nextFloat())/rows));
 float r=Math.min(h*.038f,w*.18f/Math.min(n,17));
 p.setColor(i<done?0xffffdc91:0xffa8c4df);p.setStrokeWidth(2);p.setAlpha(138);
 if(i%17>0)c.drawLine(px,py,a,z,p);p.setAlpha(255);
 if(i<done){c.drawCircle(a,z,r*.51f,p);c.drawLine(a-r,z,a+r,z,p);c.drawLine(a,z-r,a,z+r,p);}else c.drawCircle(a,z,r*.32f,p);
 px=a;py=z;
 }}
 if(name.startsWith("bay")&&w>h*2.3f){
  c.save();c.translate(w*.79f,h*.75f);c.scale(h/280,h/280);
  p.setStyle(Paint.Style.FILL);
  for(int i=0;i<9;i++){float len=22-i*1.8f,dx=5*(float)Math.sin(i*4);p.setColor(0x44ffcb76-i*0x06000000);c.drawOval(dx-len,21+i*5,dx+len,23+i*5,p);}
  poly(c,0xff151d2e,-85,0,80,0,51,18,-57,17);
  poly(c,0xff544038,-85,0,80,0,73,4,-78,4);
  p.setColor(0xff302e37);c.drawRect(-2,-132,2,2,p);
  poly(c,0xfff18a52,1,-132,35,-125,1,-116);
  poly(c,0xffedce98,-6,-107,-6,-8,-81,-7);
  poly(c,0xffcc8e61,-6,-107,-6,-8,-37,-8);
  poly(c,0xffffefd0,6,-95,68,-6,6,-11);
  poly(c,0xffebc388,6,-95,23,-10,6,-11);
  p.setShader(new RadialGradient(0,0,37,0x99ffba53,0x00ffba53,Shader.TileMode.CLAMP));c.drawCircle(0,0,37,p);p.setShader(null);p.setColor(0xffffdb8e);c.drawRect(-4,-6,4,1,p);c.restore();
 }
 c.restore();
 }
 void poly(Canvas c,int color,float... xy){
  Path a=new Path();a.moveTo(xy[0],xy[1]);for(int i=2;i<xy.length;i+=2)a.lineTo(xy[i],xy[i+1]);a.close();p.setColor(color);c.drawPath(a,p);
 }
}

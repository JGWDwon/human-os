package kr.humanos.study.orbit36;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import java.io.*;
import java.util.Random;

final class Scene extends Drawable{
 static final android.util.LruCache<String,Bitmap> pool=new android.util.LruCache<String,Bitmap>(4);
 Bitmap image;Paint p=new Paint(3);int n,done;long seed;String name;
 Scene(Context context,String key){name=key;image=pool.get(key);
 if(image==null)try(InputStream in=context.getAssets().open(key+".webp")){
 image=BitmapFactory.decodeStream(in);if(image!=null)pool.put(key,image);
 }catch(IOException ignored){}
 }
 public void setAlpha(int a){p.setAlpha(a);}
 public void setColorFilter(ColorFilter f){p.setColorFilter(f);}
 public int getOpacity(){return PixelFormat.TRANSLUCENT;}
 public void draw(Canvas c){
 Rect b=getBounds();if(image==null||b.isEmpty())return;
 float w=b.width(),h=b.height();c.save();c.translate(b.left,b.top);
 Path clip=new Path();clip.addRoundRect(0,0,w,h,22,22,Path.Direction.CW);c.clipPath(clip);
 float scale=Math.max(w/image.getWidth(),h/image.getHeight()),dw=image.getWidth()*scale,dh=image.getHeight()*scale;
 float x=(w-dw)*.75f,y=(h-dh)*(name.equals("rest")?.72f:name.startsWith("rise")?.38f:.5f);
 if(name.equals("rest") && w>h*2){
  scale=1.51f*h/image.getHeight();dw=image.getWidth()*scale;dh=image.getHeight()*scale;
  x=w-dw;y=-dh*.212f;
  Shader sky=new BitmapShader(image,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
  Matrix transform=new Matrix();transform.setScale(scale,scale);transform.postTranslate(x,y);
  sky.setLocalMatrix(transform);p.setShader(sky);c.drawRect(0,0,w,h,p);p.setShader(null);
 }
 p.setColor(Color.WHITE);c.drawBitmap(image,null,new RectF(x,y,x+dw,y+dh),p);
 p.setShader(new LinearGradient(0,0,w*.78f,0,0xdc10161c,0x0010161c,Shader.TileMode.CLAMP));c.drawRect(0,0,w,h,p);p.setShader(null);
 if(name.startsWith("home")){
   float fx=x+dw*.89f,fy=y+dh*.355f;
   float pulse=(float)(.5+.5*Math.sin(android.os.SystemClock.uptimeMillis()*.0016));
   p.setShader(new RadialGradient(fx,fy,dw*.06f,0x6bffcc71,0x00ffcc71,Shader.TileMode.CLAMP));p.setAlpha((int)(40+170*pulse));c.drawCircle(fx,fy,dw*.06f,p);p.setShader(null);p.setAlpha(255);
 }
 if(n>0){
 Random rand=new Random(seed);float px=0,py=0;int rows=(n+16)/17;
 for(int i=0;i<n;i++){
 float a=w*(.40f+.49f*(i%17+.5f)/Math.min(17,n-i/17*17)),z=h*(.17f+(.34f*(i/17+rand.nextFloat())/rows));
 float r=Math.min(h*.038f,w*.18f/Math.min(n,17));
 p.setColor(i<done?0xffffdc91:0xffa8c4df);p.setStrokeWidth(2);p.setAlpha(138);
 if(i%17>0)c.drawLine(px,py,a,z,p);p.setAlpha(255);
 if(i<done){c.drawCircle(a,z,r*.51f,p);c.drawLine(a-r,z,a+r,z,p);c.drawLine(a,z-r,a,z+r,p);}else c.drawCircle(a,z,r*.32f,p);
 px=a;py=z;
 }}
 c.restore();
 }
}

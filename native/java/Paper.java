package kr.humanos.study.orbit36;
import android.graphics.*;
import android.view.*;
import android.content.*;
import android.util.AtomicFile;
import java.util.*;
import java.io.*;

final class Paper extends View{
 interface Turn{void go(int delta);}
 final Turn turn;final float density;
 Bitmap image;float zoom=1,cx,cy,scale,left,top;
 boolean locked,permanent,straight=true;
 int highlight=0xffffc044,tool=0,ink=0xff253464;
 final Paint brush=new Paint(3);
 File file;
 static class Stroke{
  final ArrayList<PointF> points=new ArrayList<>();int mode,color;boolean keep,hidden;Path cached;
  Stroke(int m,int c,boolean k){mode=m;color=c;keep=k;}
 }
 ArrayList<Stroke> lines=new ArrayList<>();ArrayDeque<ArrayList<Stroke>> undo=new ArrayDeque<>(),redo=new ArrayDeque<>();
 private Stroke pen;
 // Eraser previews stay reversible until the S Pen lifts. Older queued saves
 // must never serialize a half-erased page, including during ACTION_CANCEL.
 private ArrayList<Stroke> beforeErase;
 private void cancelStroke(){
  if(beforeErase!=null)lines=beforeErase;
  beforeErase=null;pen=null;ex=-1;stylus=false;touches=0;invalidate();
 }
 Paper(Context c,Turn t){super(c);turn=t;density=getResources().getDisplayMetrics().density;setBackgroundColor(0xff242529);}
 void bind(Bitmap b,File f){
  if(!flush())return;cancelStroke();relativeX=Float.NaN;image=b;file=f;cx=cy=0;if(!locked)zoom=1;
  undo.clear();redo.clear();lines=new ArrayList<>();
  AtomicFile af=new AtomicFile(f);
  if(af.getBaseFile().exists()||new File(f.getPath()+".bak").exists())try(DataInputStream in=new DataInputStream(new BufferedInputStream(af.openRead()))){
    int n=in.readInt(),remaining=1500000;if(n<0||n>100000)throw new IOException();for(int i=0;i<n;i++){
     int mode=in.readInt(),color=in.readInt(),keep=in.readUnsignedByte(),size=in.readInt();
     if(mode<0||mode>2||keep>1||size<1||size>remaining)throw new IOException();
     remaining-=size;Stroke s=new Stroke(mode,color,keep==1);
     for(int j=0;j<size;j++){
      float x=in.readFloat(),y=in.readFloat();
      if(!Float.isFinite(x)||!Float.isFinite(y))throw new IOException();
      s.points.add(new PointF(x,y));
     }
     lines.add(s);
    }
    if(in.read()!=-1)throw new IOException();
  }catch(Exception e){error("필기를 읽지 못했어요. 이 쪽은 저장하지 않습니다.");file=null;}
  invalidate();
 }
 void error(String m){android.widget.Toast.makeText(getContext(),m,1).show();}
 static final java.util.concurrent.ExecutorService writer=java.util.concurrent.Executors.newSingleThreadExecutor();
 final android.os.Handler main=new android.os.Handler(android.os.Looper.getMainLooper());
 final Runnable later=this::submit;
 boolean dirty;
 java.util.concurrent.Future<Boolean> pending;
 int writes;
 Runnable position=()->{};
 void save(){
  invalidate();if(file==null||dirty)return;
  dirty=true;main.postDelayed(later,400);
 }
 void submit(){
  main.removeCallbacks(later);if(!dirty)return;
  dirty=false;File dest=file;ArrayList<Stroke> snapshot=new ArrayList<>(beforeErase==null?lines:beforeErase);writes++;
  pending=writer.submit(()->{
   try{write(dest,snapshot);return true;}
   catch(Exception e){main.post(()->error("필기 저장 실패 · 저장 공간을 확인하세요."));return false;}
  });
 }
 boolean flush(){
  submit();if(pending==null)return true;
  try{if(!pending.get()){dirty=true;return false;}pending=null;return true;}catch(Exception e){dirty=true;return false;}
 }
 static void write(File dest,ArrayList<Stroke> snapshot)throws IOException{
  AtomicFile af=new AtomicFile(dest);FileOutputStream os=null;
  try{os=af.startWrite();DataOutputStream o=new DataOutputStream(new BufferedOutputStream(os));
   o.writeInt(snapshot.size());
   for(Stroke s:snapshot){o.writeInt(s.mode);o.writeInt(s.color);o.writeBoolean(s.keep);o.writeInt(s.points.size());for(PointF p:s.points){o.writeFloat(p.x);o.writeFloat(p.y);}}
   o.flush();af.finishWrite(os);
  }catch(IOException e){if(os!=null)af.failWrite(os);throw e;}
 }
 void checkpoint(){checkpoint(lines);}
 void checkpoint(ArrayList<Stroke> original){undo.add(new ArrayList<>(original));if(undo.size()>30)undo.removeFirst();redo.clear();}
 void undo(boolean forward){ArrayDeque<ArrayList<Stroke>> a=forward?redo:undo,b=forward?undo:redo;if(!a.isEmpty()){b.add(lines);lines=a.removeLast();save();}}
 File trash(){return new File(file.getParentFile(),"removed-"+file.getName());}
 void wipe(){
  if(file==null)return;
  ArrayList<Stroke> removed=new ArrayList<>();for(Stroke s:lines)if(!s.keep)removed.add(s);
  if(removed.isEmpty()){error("이 쪽에 지울 풀이가 없어요.");return;}
  try{
   write(trash(),removed);
   File[] recent=file.getParentFile().listFiles(f->f.getName().matches("removed-"+Backup.INK));
   if(recent!=null){Arrays.sort(recent,Comparator.comparingLong(File::lastModified).reversed());for(int i=10;i<recent.length;i++)if(!recent[i].equals(trash()))recent[i].delete();}
  }catch(IOException e){error("복구용 사본을 만들지 못해 풀이를 유지했어요.");return;}
  checkpoint();lines.removeIf(s->!s.keep);save();error("이 쪽의 풀이를 지웠어요 · 풀이 복구로 되살릴 수 있어요.");
 }
 boolean recover(){
  if(file==null||!trash().isFile()){error("이 쪽에 복구할 풀이가 없어요.");return false;}
  try{
   InkCheck.validate(trash());
   Paper old=new Paper(getContext(),turn);old.bind(image,trash());if(old.file==null)return false;
   HashSet<String> known=new HashSet<>();for(Stroke s:lines)if(!s.keep)known.add(signature(s));
   checkpoint();for(Stroke s:old.lines)if(!known.contains(signature(s)))lines.add(s);
   save();if(!flush())return false;
   trash().delete();error("기존 필기와 새 풀이를 유지하고 복구했어요.");return true;
  }catch(Exception e){error("복구용 사본을 읽지 못했어요.");return false;}
 }
 String signature(Stroke s){
  StringBuilder b=new StringBuilder().append(s.mode).append('/').append(s.color);
  for(PointF p:s.points)b.append('/').append(p.x).append(',').append(p.y);
  return b.toString();
 }
 void drawStroke(Canvas c,Stroke s){
  if(s.points.isEmpty()||s.hidden)return;PointF p=s.points.get(0),q=s.points.get(s.points.size()-1);
  brush.setStyle(Paint.Style.STROKE);brush.setStrokeCap(Paint.Cap.ROUND);brush.setStrokeJoin(Paint.Join.ROUND);
  brush.setStrokeWidth(s.mode==2?18:s.mode==1?12:1.9f);brush.setColor(s.mode==2?0xffb5afe8:s.mode==1?(s.color&0xffffff)|0x69000000:s.color);
  Path path=s.cached;
  if(path==null){
   path=new Path();path.moveTo(p.x,p.y);
   for(PointF a:s.points)path.lineTo(a.x,a.y);path.lineTo(q.x+.04f,q.y);
   if(s!=pen)s.cached=path;
  }
  c.drawPath(path,brush);
 }
 float ex=-1,ey;
 float relativeX=Float.NaN,relativeY;
 float widthBase(){return Math.min(getWidth(),865*density);}
 void restoreOffset(){
  if(Float.isNaN(relativeX)||getWidth()<1)return;
  cx=relativeX*widthBase();cy=relativeY*widthBase();relativeX=Float.NaN;
 }
 protected void onSizeChanged(int w,int h,int oldW,int oldH){
  super.onSizeChanged(w,h,oldW,oldH);
  if(!Float.isNaN(relativeX))restoreOffset();
  else if(oldW>0&&w>0){
   float ratio=Math.min(w,865*density)/Math.min(oldW,865*density);
   cx*=ratio;cy*=ratio;
  }
 }
 protected void onDraw(Canvas c){
  restoreOffset();
  if(image==null)return;
  float w=widthBase()*zoom,h=w*image.getHeight()/image.getWidth();float bound=Math.max(0,(w-getWidth())/2);
  cx=Math.max(-bound,Math.min(bound,cx));cy=Math.max(Math.min(0,getHeight()-h),Math.min(0,cy));
  left=(getWidth()-w)/2+cx;top=cy;scale=w/800f;
  brush.setAlpha(255);c.drawBitmap(image,null,new RectF(left,top,left+w,top+h),brush);
  c.save();c.clipRect(left,top,left+w,top+h);c.translate(left,top);c.scale(scale,scale);
  for(Stroke s:lines)drawStroke(c,s);if(pen!=null)drawStroke(c,pen);c.restore();
  if(ex>=0){brush.setStyle(Paint.Style.FILL);brush.setColor(0x66ffffff);c.drawCircle(ex,ey,18*density,brush);brush.setStyle(Paint.Style.STROKE);brush.setColor(0xff514e82);brush.setStrokeWidth(1.5f*density);c.drawCircle(ex,ey,18*density,brush);}
 }
 PointF point(float x,float y){return new PointF((x-left)/scale,(y-top)/scale);}
 PointF nib(float x,float y){
  PointF p=point(x,y);
  p.x=Math.max(0,Math.min(800,p.x));p.y=Math.max(0,Math.min(800f*image.getHeight()/image.getWidth(),p.y));
  return p;
 }
 boolean near(Stroke s,PointF p,float rad){
  PointF a=s.points.get(0);for(PointF b:s.points){
   float dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(.001f,dx*dx+dy*dy)));
   if(Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)<rad)return true;a=b;
  }return false;
 }
 void erase(float x,float y){
  ex=x;ey=y;PointF p=point(x,y);float radius=18*density/scale;
  ArrayList<Stroke> out=new ArrayList<>();boolean changed=false;
  for(Stroke s:lines){
   if(!near(s,p,radius)){out.add(s);continue;}
   changed=true;if(tool==4||s.mode==2)continue;
   Stroke part=null;PointF a=s.points.get(0);
   for(PointF b:s.points){
    int steps=1+(int)Math.min(4095,Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,radius/3));
    for(int i=1;i<=steps;i++){
     float px=a.x+(b.x-a.x)*i/steps,py=a.y+(b.y-a.y)*i/steps;
     if(Math.hypot(px-p.x,py-p.y)<radius){part=null;continue;}
     if(part==null){part=new Stroke(s.mode,s.color,s.keep);out.add(part);}
     part.points.add(new PointF(px,py));
    }a=b;
   }
  }if(changed)lines=out;invalidate();
 }
 boolean stylus,eraser,started;int touches;float sx,sy,lastX,lastY,span,span0,base;boolean pinch;
 long down;
 public boolean onTouchEvent(MotionEvent e){
  if(image==null||scale==0)return true;
  getParent().requestDisallowInterceptTouchEvent(true);
  int act=e.getActionMasked(),count=e.getPointerCount();
  if(act==MotionEvent.ACTION_CANCEL){cancelStroke();return true;}
  int ip=-1;
  for(int i=0;i<count;i++)if(e.getToolType(i)==MotionEvent.TOOL_TYPE_STYLUS||e.getToolType(i)==MotionEvent.TOOL_TYPE_ERASER){ip=i;break;}
  if(ip>=0||e.getToolType(0)==MotionEvent.TOOL_TYPE_MOUSE){
   if(ip<0)ip=0;float x=e.getX(ip),y=e.getY(ip);PointF p=point(x,y);
   if((act==0||act==5)&&ip==e.getActionIndex()){
    cancelStroke();
    if(file==null||p.x<0||p.x>800||p.y<0||p.y>800f*image.getHeight()/image.getWidth())return true;
    stylus=true;eraser=tool>=3||e.getToolType(ip)==MotionEvent.TOOL_TYPE_ERASER||(e.getButtonState()&MotionEvent.BUTTON_STYLUS_PRIMARY)!=0;
    if(eraser){beforeErase=lines;erase(x,y);}else{pen=new Stroke(tool,tool==1?highlight:ink,permanent||tool==2);pen.points.add(p);}
   }else if(stylus&&act==2){
    if(eraser)erase(x,y);else if(pen!=null){
     if((pen.mode==1&&straight)||pen.mode==2){if(pen.points.size()>1)pen.points.remove(1);}else for(int j=0;j<e.getHistorySize();j++)pen.points.add(nib(e.getHistoricalX(ip,j),e.getHistoricalY(ip,j)));
     pen.points.add(nib(x,y));
    }
   }else if(stylus&&(act==1||act==6)&&ip==e.getActionIndex()){
    if((e.getFlags()&MotionEvent.FLAG_CANCELED)!=0){cancelStroke();return true;}
    if(pen!=null){
     checkpoint();p=nib(x,y);
     PointF a=pen.points.get(0);float dx=p.x-a.x,dy=p.y-a.y;double len=Math.hypot(dx,dy);
     boolean line=pen.mode==2||pen.mode==1&&straight;
     if(pen.mode==0&&len>56){line=true;for(PointF q:pen.points)if(Math.abs((q.x-a.x)*dy-(q.y-a.y)*dx)/len>3.5){line=false;break;}}
     if(line){pen.points.clear();pen.points.add(a);if(Math.abs(dy)<Math.abs(dx)*.09)p.y=a.y;}
     pen.points.add(p);lines.add(pen);pen=null;save();
    }else if(beforeErase!=null){
     ArrayList<Stroke> original=beforeErase;beforeErase=null;
     if(lines!=original){checkpoint(original);save();}
    }
    stylus=false;ex=-1;
   }invalidate();return true;
  }
  if(stylus)return true;
  if(count>2){touches=0;return true;}
  float x=e.getX(),y=e.getY(),dist=0;
  if(count==2){dist=(float)Math.hypot(x-e.getX(1),y-e.getY(1));x=(x+e.getX(1))/2;y=(y+e.getY(1))/2;}
  if(act==0||act==5){
   down=e.getEventTime();touches=count;lastX=sx=x;lastY=sy=y;span0=span=dist;pinch=false;base=cx;started=false;
  }else if(touches==count&&act==2&&(!locked||count==2)){
   if(count==2&&!locked&&span>0){
    if(Math.abs(dist-span0)>12*density)pinch=true;
    float nz=Math.min(4,Math.max(1,zoom*dist/span)),ratio=nz/zoom;
    cx=(cx+getWidth()/2f-lastX)*ratio+lastX-getWidth()/2f;cy=(cy-lastY)*ratio+lastY;zoom=nz;span=dist;
   }
   cx+=x-lastX;cy+=y-lastY;lastX=x;lastY=y;invalidate();
  }else if((act==1||act==6)&&count==touches){
   position.run();touches=0;float dx=x-sx,dy=y-sy;
   if(count==1&&Math.hypot(dx,dy)<8*density){
    PointF p=point(x,y);for(Stroke s:lines)if(s.mode==2&&near(s,p,15)){s.hidden=!s.hidden;invalidate();return true;}
    if(!locked&&zoom==1&&(x<left+getWidth()*.09||x>getWidth()-left-getWidth()*.09))turn.go(x<getWidth()/2?-1:1);
   }else if((!locked||count==2)&&!pinch&&Math.abs(dx)>65*density&&Math.abs(dx)>Math.abs(dy)*2&&e.getEventTime()-down<800&&zoom==1){cx=base;turn.go(dx<0?1:-1);}
  }return true;
 }
}

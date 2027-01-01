package kr.humanos.study.orbit36;

import android.content.SharedPreferences;
import java.io.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static kr.humanos.study.orbit36.Data.*;

final class Continuation {
 static String point(Q q,Round a){return q.key(a,a.day())+"/"+q.pid+"/"+q.i;}
 static void remember(Study s){
  Paper p=s.paper;
  if(p==null||s.page<1||!s.screen.equals("reader")||p.image==null)return;
  s.prefs.edit().putString("readerSession",s.end>0?s.timerId:"").putString("returnBook",s.key).putString("openBook",s.key).putInt("openPage",s.page)
   .putString("openRound",s.review==null?"":s.review.key())
   .putString("openQ",s.review==null?"":point(s.queue.get(s.idx),s.review))
   .putString("openMode",s.kind).putInt("openPattern",s.pat)
   .putFloat("openZoom",p.zoom).putBoolean("pageUnits",true).putFloat("openX",!Float.isNaN(p.relativeX)?p.relativeX:p.cx/Math.max(1f,p.widthBase()))
   .putFloat("openY",!Float.isNaN(p.relativeX)?p.relativeY:p.cy/Math.max(1f,p.widthBase())).putBoolean("openFull",s.fullscreen).apply();
 }
 static boolean resume(Study s){return restoreView(s,false);}
 static boolean backToTask(Study s){return restoreView(s,true);}
 static boolean restoreView(Study s,boolean byButton){
  if(byButton&&(s.end<=0||!s.timerId.equals(s.prefs.getString("readerSession",""))))return false;
  SharedPreferences p=s.prefs;
  String k=p.getString(byButton?"returnBook":"openBook",""),id=p.getString("openRound",""),subject=k.startsWith("cost")?COST:FIN;
  int pg=p.getInt("openPage",0);
  if(!k.matches("(cost|finance)[PQ]")||!s.has(k)||pg<1||pg>p.getInt(k+"count",0))return false;
  if(s.end>0&&(!id.equals(s.timerKey)||!subject.equals(s.timerSub)))return false;
  if(!id.isEmpty()){
   Round a=null;
   for(Round r:s.data.range(null,LocalDate.of(2199,12,31)))if(id.equals(r.key())){a=r;break;}
   if(a==null||a.done()||a.f==null||!subject.equals(a.sub()))return false;
   List<Q> qs=s.data.queue(a);int n=0;
   while(n<qs.size()&&!point(qs.get(n),a).equals(p.getString("openQ","")))n++;
   if(n==qs.size())return false;
   s.review=a;s.queue=qs;s.idx=n;s.kind="review";s.pickKey=id;s.selected=a.date();
   s.week=a.date().with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
  }else{s.review=null;s.kind=p.getString("openMode","lecture");}
  s.sub=subject;s.pat=p.getInt("openPattern",1);s.fullscreen=p.getBoolean("openFull",false);
  s.autoStart=false;s.restoringPage=pg;s.reader(k,pg);return true;
 }
 static final ExecutorService worker=Executors.newSingleThreadExecutor();
 static File[] history(File root){
  File[] list=root.listFiles(f->f.getName().matches("auto-[0-9]{4}-[0-9]{2}-[0-9]{2}[.]zip"));
  if(list==null)return new File[0];
  Arrays.sort(list,Comparator.comparing(File::getName).reversed());return list;
 }
 static void create(File root,String json,LocalDate day)throws Exception{create(root,json,day,Backup.generation);}
 static void create(File root,String json,LocalDate day,long generation)throws Exception{
  File out=new File(root,"auto-"+day+".zip"),tmp=new File(root,".auto.tmp");
  try{
   if(root.getUsableSpace()<32L*1024*1024)throw new IOException();
   try(FileOutputStream dest=new FileOutputStream(tmp)){Backup.save(root,json,dest,null);}
   if(generation!=Backup.generation)return;
   if(!tmp.renameTo(out))throw new IOException();
   File[] list=history(root);for(int i=3;i<list.length;i++)list[i].delete();
  }finally{tmp.delete();}
 }
 static void schedule(Study s){
  if(s.data==null||!s.prefs.getBoolean("autoEnabled",true))return;
  if(!s.flushPages())return;
  if(!s.file("study").exists()){
   File[] ink=s.getFilesDir().listFiles(f->f.getName().matches(Backup.INK));
   if(ink==null||ink.length==0)return;
  }
  File root=s.getFilesDir();SharedPreferences prefs=s.prefs;
  LocalDate day=LocalDate.now();File out=new File(root,"auto-"+day+".zip");
  if(out.exists()&&Math.abs(System.currentTimeMillis()-out.lastModified())<1800000L)return;
  long generation=Backup.generation;String json=s.data.pack();
  worker.execute(()->{
   if(!prefs.getBoolean("autoEnabled",true)||out.exists()&&Math.abs(System.currentTimeMillis()-out.lastModified())<1800000L)return;
   if(generation!=Backup.generation)return;
   try{create(root,json,day,generation);prefs.edit().remove("autoFailed").apply();}
   catch(Exception e){if(generation==Backup.generation)prefs.edit().putBoolean("autoFailed",true).apply();}
  });
 }
}

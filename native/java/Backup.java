package kr.humanos.study.orbit36;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;
import org.json.*;
import android.net.Uri;

final class Backup {
 static final String INK="ink-(finance|cost)[PQ]-[0-9]{1,5}";
 static final long LIMIT=512L*1024*1024;
 static final int RECORDS=1, PAGES=2, BOTH=3;
 final Study s;
 final File dir;
 final ArrayList<File> pages=new ArrayList<>();
 Data records;
 JSONObject marks;
 String stamp="";
 Backup(Study app){s=app;dir=new File(s.getCacheDir(),Data.uid());}
 static void add(ZipOutputStream z,String name,String text)throws Exception{
  z.putNextEntry(new ZipEntry(name));z.write(text.getBytes(StandardCharsets.UTF_8));z.closeEntry();
 }
 static long copy(InputStream in,OutputStream out,long limit,Study.Work work,CRC32 crc)throws Exception{
  byte[] buf=new byte[65536];long n=0;int k;
  while((k=in.read(buf))!=-1){
   if(work!=null&&work.cancelled)throw new InterruptedIOException();
   n+=k;if(n>limit)throw new IOException("백업 용량을 확인하세요.");
   if(crc!=null)crc.update(buf,0,k);out.write(buf,0,k);
  }return n;
 }
 static int save(File root,String json,OutputStream output,Study.Work w)throws Exception{
  try(ZipOutputStream z=new ZipOutputStream(new BufferedOutputStream(output))){
   long total=json.getBytes(StandardCharsets.UTF_8).length;
   if(total>64000000)throw new IOException("기록 용량 초과");
   add(z,"study.json",json);int count=0;
   File[] items=root.listFiles();if(items==null)throw new IOException();
   for(File f:items)if(f.getName().matches(INK)){
    InkCheck.validate(f);
    z.putNextEntry(new ZipEntry(f.getName()));
    try(InputStream in=new FileInputStream(f)){total+=copy(in,z,LIMIT-total,w,null);}
    z.closeEntry();count++;
   }
   add(z,"human-os.json",Data.obj("format",1,"pages",count,"date",java.time.LocalDate.now().toString()).toString());
   return count;
  }
 }
 void load(InputStream source,Study.Work w)throws Exception{
  if(!dir.mkdirs())throw new IOException();
  File archive=new File(dir,"input");
  try(InputStream in=new BufferedInputStream(source);OutputStream out=new FileOutputStream(archive)){
   copy(in,out,LIMIT+8*1024*1024,w,null);
  }
  int first;try(InputStream in=new FileInputStream(archive)){first=in.read();}
  if(first!='P'){parse(archive);return;}
  long total=0;
  try(ZipFile z=new ZipFile(archive)){
   Enumeration<? extends ZipEntry> entries=z.entries();
   while(entries.hasMoreElements()){
    ZipEntry e=entries.nextElement();String name=e.getName();boolean ink=name.matches(INK);
    if(!ink&&!name.equals("study.json")&&!name.equals("marks.json")&&!name.equals("human-os.json"))throw new IOException("다른 앱의 파일입니다.");
    File f=new File(dir,name);if(!f.createNewFile())throw new IOException("중복 항목");
    CRC32 crc=new CRC32();
    try(InputStream in=z.getInputStream(e);OutputStream out=new FileOutputStream(f)){
     long n=copy(in,out,LIMIT+8192-total,w,crc);total+=n;
     if(n!=e.getSize()||crc.getValue()!=e.getCrc())throw new IOException("손상된 파일");
    }
    if(ink){InkCheck.validate(f);pages.add(f);}
   }
  }
  File study=new File(dir,"study.json"),meta=new File(dir,"human-os.json"),old=new File(dir,"marks.json");
  if(study.exists()&&meta.exists()&&!old.exists()){
   JSONObject descriptor=json(meta);
   if(descriptor.getInt("format")!=1||descriptor.getInt("pages")!=pages.size())throw new IOException("백업 구성 오류");
   stamp=java.time.LocalDate.parse(descriptor.getString("date")).toString();parse(study);
  }else if(old.exists()&&!study.exists()&&!meta.exists())marks=json(old);
  else throw new IOException("백업 구성 오류");
 }
 JSONObject json(File f)throws Exception{return new JSONObject(Study.read(new FileInputStream(f)));}
 void parse(File f)throws Exception{
  JSONObject j=json(f);if(j.isNull("lectures")||j.isNull("pomodoro"))throw new IOException("학습 기록이 아닙니다.");
  records=new Data(j,s.map,s.guide,Data.obj());
 }
 void clear(){s.clearRestore(dir);}
 void apply(int mode)throws Exception{
  boolean ink=(mode&PAGES)!=0,study=(mode&RECORDS)!=0;
  if(mode<1||mode>3||ink&&pages.isEmpty()&&records!=null||study&&records==null&&marks==null||s.end>0)throw new IOException();
  Data next=study&&records!=null?records:s.data;
  if(study&&records==null){next=new Data(new JSONObject(s.data.pack()),s.map,s.guide,Data.obj());next.marks=marks;}
  if(study)Study.write(s.file("study.previous"),s.data.pack());
  ArrayList<File> touched=new ArrayList<>();
  try{
   if(ink)for(File f:pages){
    File target=s.file(f.getName()),old=new File(dir,"old-"+f.getName());
    if(target.exists()&&!target.renameTo(old))throw new IOException();
    touched.add(target);if(!f.renameTo(target))throw new IOException();
   }
   if(study)Study.write(s.file("study"),next.pack());
   s.data=next;
  }catch(Exception err){
   boolean ok=true;
   for(File target:touched){
    File old=new File(dir,"old-"+target.getName());
    if(old.exists()){if(!old.renameTo(target))ok=false;}
    else if(target.exists()&&!target.delete())ok=false;
   }
   if(ok)clear();throw err;
  }
  clear();
 }
}

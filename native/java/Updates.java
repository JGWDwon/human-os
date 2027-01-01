package kr.humanos.study.orbit36;
import android.content.Intent;
import android.content.pm.*;
import android.net.Uri;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;
import org.json.JSONObject;

final class Updates {
 static final String RELEASES="https://github.com/JGWDwon/human-os/releases/";
 static final String LATEST=RELEASES+"latest/download/human-os-update.json";
 static final String MIME="application/vnd.android.package-archive";
 final Study host;
 Updates(Study h){host=h;}
 static class Release{
  final String version,sha;final long code;
  Release(JSONObject j)throws Exception{
   version=j.getString("version");sha=j.getString("sha256");code=j.getLong("code");
   if(!version.matches("[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}")||!sha.matches("[a-f0-9]{64}")||code<1)throw new IOException();
  }
  String url(){return RELEASES+"download/android-v"+version+"/HumanOS-"+version+".apk";}
 }
 static boolean allowed(URL u){
  String h=u.getHost();return "https".equals(u.getProtocol())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&
    (h.equals("github.com")||h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com"));
 }
 static byte[] fetch(String address,File target,Study s,Study.Work w)throws Exception{
  URL u=new URL(address);
  for(int hops=0;hops<6&&allowed(u)&&!w.cancelled;hops++){
   HttpURLConnection c=(HttpURLConnection)u.openConnection();
   try{
    c.setConnectTimeout(10000);c.setReadTimeout(15000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);
    c.setRequestProperty("Accept-Encoding","identity");c.setRequestProperty("User-Agent","HumanOS-Android");
    int status=c.getResponseCode();
    if(status>=300&&status<400){u=new URL(u,c.getHeaderField("Location"));continue;}
    if(status!=200)throw new IOException();
    int max=target==null?8192:67000000,total=0,len=c.getContentLength();
    MessageDigest digest=MessageDigest.getInstance("SHA-256");
    ByteArrayOutputStream small=new ByteArrayOutputStream();
    try(InputStream in=c.getInputStream();OutputStream out=target==null?small:new FileOutputStream(target)){
     w.stream=in;byte[] buf=new byte[32768];int n;
     while((n=in.read(buf))!=-1){
      total+=n;if(total>max||w.cancelled)throw new IOException();
      out.write(buf,0,n);digest.update(buf,0,n);
      if(target!=null)s.update(w,"업데이트 다운로드",total/1024+" KB",len>0?(int)(100L*total/len):-1);
     }
    }
    if(total==0||len>0&&total!=len)throw new IOException();
    return target==null?small.toByteArray():digest.digest();
   }finally{c.disconnect();}
  }
  throw new IOException();
 }
 void check(){
  Study.Work w=host.busy("업데이트 확인");host.update(w,"GitHub 정식 버전 확인 중","학습 기록과 교재는 전송하지 않아요.",-1);
  host.io.execute(()->{try{
   Release r=new Release(new JSONObject(new String(fetch(LATEST,null,host,w),"UTF-8")));
   PackageInfo current=host.getPackageManager().getPackageInfo(host.getPackageName(),0);
   host.finishWork(w,()->{
    if(r.code<=current.getLongVersionCode()){host.toast("최신 버전이에요  ·  "+current.versionName);return;}
    if(host.end>0){host.toast("새 버전 "+r.version+"  ·  집중 종료 후 업데이트하세요.");return;}
    host.ask("Human OS  "+r.version,"현재 "+current.versionName+"에서 업데이트합니다. 기록은 그대로 유지돼요. 다운로드 후 Android 설치 화면에서 승인해 주세요.","다운로드",()->download(r));
   });
  }catch(Exception e){host.finishWork(w,this::fallback);}});
 }
 void fallback(){
  host.ask("업데이트를 확인하지 못했어요","연결 또는 배포 파일을 확인할 수 없어요. 현재 앱은 그대로 사용할 수 있어요.","GitHub 열기",()->{
   try{host.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(RELEASES+"latest")));}catch(Exception e){host.toast("브라우저를 열 수 없어요.");}
  });
 }
 void download(Release r){
  Study.Work w=host.busy("Human OS  "+r.version);
  host.io.execute(()->{
   File f=new File(host.getCacheDir(),Data.uid().replace("-","")+".apk");
   try{
    String sum=String.format(java.util.Locale.US,"%064x",new java.math.BigInteger(1,fetch(r.url(),f,host,w)));
    if(!sum.equals(r.sha)||w.cancelled)throw new IOException();
    PackageManager pm=host.getPackageManager();
    PackageInfo apk=pm.getPackageArchiveInfo(f.getPath(),PackageManager.GET_SIGNING_CERTIFICATES);
    PackageInfo current=pm.getPackageInfo(host.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
    if(apk==null||!current.packageName.equals(apk.packageName)||!r.version.equals(apk.versionName)||r.code!=apk.getLongVersionCode()||r.code<=current.getLongVersionCode()||
       apk.signingInfo==null||current.signingInfo==null||!Arrays.equals(apk.signingInfo.getApkContentsSigners(),current.signingInfo.getApkContentsSigners()))throw new IOException();
    host.finishWork(w,()->install(f));
   }catch(Exception e){f.delete();host.finishWork(w,this::fallback);}
  });
 }
 File pending;
 void install(File f){
  if(host.end>0){host.toast("집중을 마친 뒤 업데이트해 주세요.");return;}
  try{
   if(!host.getPackageManager().canRequestPackageInstalls()){
    host.ask("앱 설치 권한","Human OS에서 업데이트를 열려면 이 출처의 앱 설치를 허용하고 돌아오세요.","권한 설정",()->{
     try{pending=f;host.startActivityForResult(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+host.getPackageName())),707);}
     catch(Exception e){pending=null;fallback();}
    });return;
   }
   Uri uri=Uri.parse("content://"+host.getPackageName()+".image/"+f.getName());
   host.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,MIME).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
  }catch(Exception e){fallback();}
 }
 void back(){File f=pending;pending=null;if(f!=null&&f.exists()&&host.getPackageManager().canRequestPackageInstalls())install(f);else host.toast("설치를 보류했어요.");}
}

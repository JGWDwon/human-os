package kr.humanos.study.orbit36;
import android.content.*;import android.database.*;import android.net.Uri;import android.os.ParcelFileDescriptor;import java.io.*;
public final class Packet extends ContentProvider{
 public boolean onCreate(){return true;}
 private File file(Uri uri){
  String part=uri.getPath();
  if(part==null||!part.matches("/[a-f0-9]{32}[.](png|json|apk)"))throw new IllegalArgumentException();
  File f=new File(getContext().getCacheDir(),part.substring(1));
  if(!f.isFile()||System.currentTimeMillis()-f.lastModified()>3600000L)throw new IllegalArgumentException();
  return f;
 }
 public String getType(Uri uri){return uri.getPath().endsWith(".apk")?Updates.MIME:uri.getPath().endsWith(".json")?"application/json":"image/png";}
 public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
  if(!"r".equals(mode))throw new FileNotFoundException();
  try{return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.MODE_READ_ONLY);}catch(IllegalArgumentException e){throw new FileNotFoundException();}
 }
 public Cursor query(Uri uri,String[] cols,String a,String[] args,String sort){
  File f=file(uri);if(cols==null)cols=new String[]{"_display_name","_size"};
  MatrixCursor cursor=new MatrixCursor(cols);MatrixCursor.RowBuilder row=cursor.newRow();
  for(String s:cols){if(s.equals("_size"))row.add(f.length());else if(s.equals("_display_name"))row.add(uri.getPath().endsWith(".apk")?"HumanOS.apk":uri.getPath().endsWith(".json")?"human-os-backup.json":"Study.png");else row.add(null);}return cursor;
 }
 public Uri insert(Uri u,ContentValues cv){throw new UnsupportedOperationException();}
 public int update(Uri u,ContentValues cv,String s,String[] a){throw new UnsupportedOperationException();}
 public int delete(Uri u,String s,String[] args){throw new UnsupportedOperationException();}
}

package kr.humanos.study.orbit36;
import java.io.*;
import java.time.*;
import java.util.*;
import org.json.*;
import static kr.humanos.study.orbit36.Data.*;
final class Legacy{
 final Map<String,byte[]> files=new LinkedHashMap<>();
 final Map<String,String> results=new LinkedHashMap<>();
 int skipped,marks;
 final String subject;
 Legacy(JSONObject payload,JSONObject widths,Data data,File root)throws Exception{
  String[] tag=payload.getString("key").split(":",3);if(tag.length!=3||!tag[0].equals("ink12")||!(tag[1].equals(FIN)||tag[1].equals(COST)))throw new IOException("InkLab 과목을 확인하세요.");
  subject=tag[1];String[] ids=tag[2].split("/");
  JSONObject db=payload.getJSONObject("db"),sheets=db.getJSONObject("sheets");if(db.getInt("v")!=1)throw new IOException("지원하지 않는 필기 버전입니다.");
  for(Iterator<String> it=sheets.keys();it.hasNext();){
   String id=it.next();JSONArray lines=sheets.getJSONArray(id);if(lines.length()==0)continue;
   if(!id.matches("[01]-[1-9][0-9]{0,3}")){skipped++;continue;}
   int slot=id.charAt(0)-48,page=Integer.parseInt(id.substring(2));
   String key=(subject.equals(FIN)?"finance":"cost")+(slot==0?"P":"Q");
   String name="ink-"+key+"-"+page;
   if(slot>=ids.length||new File(root,name).exists()){skipped++;continue;}
   String ident=ids[slot];JSONArray dims=widths.optJSONArray(key+":"+ident.substring(ident.lastIndexOf('-')+1));if(dims==null||page>dims.length()){skipped++;continue;}
   double scale=800/dims.getDouble(page-1);
   ByteArrayOutputStream bytes=new ByteArrayOutputStream();DataOutputStream out=new DataOutputStream(bytes);out.writeInt(lines.length());
   for(int i=0;i<lines.length();i++){
    JSONObject line=lines.getJSONObject(i);String type=line.getString("type");
    if(!Arrays.asList("per","temp","hi","mask").contains(type))throw new IOException("알 수 없는 도구입니다.");
    int mode=type.equals("mask")?2:type.equals("hi")?1:0;
    out.writeInt(mode);String color=line.optString("col","#253464");
    out.writeInt(color.matches("#[0-9a-fA-F]{6}")?0xff000000|Integer.parseInt(color.substring(1),16):0xff253464);
    out.writeBoolean(!type.equals("temp")&&!line.optBoolean("temporary"));JSONArray pts=line.getJSONArray("pts");if(pts.length()==0)throw new IOException();
    out.writeInt(pts.length());for(int j=0;j<pts.length();j++){
     JSONArray pt=pts.getJSONArray(j);for(int k=0;k<2;k++){
      double x=pt.getDouble(k)*scale;if(!Double.isFinite(x)||Math.abs(x)>100000)throw new IOException();out.writeFloat((float)x);
     }
    }
   }out.close();files.put(name,bytes.toByteArray());
  }
  JSONObject old=db.getJSONObject("results");
  for(Round r:data.range(null,LocalDate.MAX)){
   if(!subject.equals(r.sub())||r.f==null)continue;
   for(JSONObject p:list(r.f.optJSONArray("patterns"))){
    if(p.optBoolean("archived"))continue;
    int n=num(p);JSONObject catalog=data.pattern(subject,n);if(catalog==null)continue;
    for(JSONObject row:list(catalog.optJSONArray("obj"))){
     String code=row.optString("code");if(!code.matches("[A-Z]-[0-9]+"))continue;
     int prior=(code.charAt(0)-65)*100+Integer.parseInt(code.substring(2));
     String before=r.day()+":"+n+":o:"+prior,value=old.optString(before,"");
     if(!Arrays.asList("○","△","×","—").contains(value))continue;
     String id=new Q(p,-1,row.optInt("page"),code,row.optInt("day")).key(r,r.day());
     if(data.marks.has(id))continue;
     results.put(id,value);
    }
   }
  }
  marks=results.size();
 }
 void install(File root,Data d)throws Exception{
  ArrayList<File> added=new ArrayList<>();try{
   for(String name:files.keySet()){File f=new File(root,name);if(!f.createNewFile())throw new IOException();added.add(f);
    try(FileOutputStream out=new FileOutputStream(f)){out.write(files.get(name));out.getFD().sync();}
   }
   for(String key:results.keySet())if(!d.marks.has(key))set(d.marks,key,results.get(key));
  }catch(Exception e){for(File f:added)f.delete();throw e;}
 }
}

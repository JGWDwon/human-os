package kr.humanos.study.orbit36;
import java.io.*;
final class InkCheck {
 static void validate(File f)throws IOException{
  try(DataInputStream in=new DataInputStream(new BufferedInputStream(new FileInputStream(f)))){
   int count=in.readInt(),remaining=1500000;
   if(count<0||count>100000)throw new IOException("필기 획 수 오류");
   for(int i=0;i<count;i++){
    int mode=in.readInt();in.readInt();int keep=in.readUnsignedByte(),points=in.readInt();
    if(mode<0||mode>2||keep>1||points<=0||points>remaining)throw new IOException("필기 형식 오류");
    remaining-=points;
    for(int j=0;j<points*2;j++)if(!Float.isFinite(in.readFloat()))throw new IOException("필기 좌표 오류");
   }
   if(in.read()!=-1)throw new IOException("필기 크기 오류");
  }
 }
}

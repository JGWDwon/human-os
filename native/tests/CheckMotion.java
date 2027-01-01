import java.io.File;
import javax.imageio.ImageIO;

/** Compare only the illustrated area. Exclude Android's clock and all controls. */
class CheckMotion {
 public static void main(String... paths) throws Exception {
  var first=ImageIO.read(new File(paths[0]));
  int w=first.getWidth(),h=first.getHeight(),max=0;
  for(int i=1;i<paths.length;i++){
   var next=ImageIO.read(new File(paths[i]));
   int changes=0;
   for(int x=w*31/100;x<w*54/100;x++)for(int y=h*52/100;y<h*85/100;y++){
    if(first.getRGB(x,y)!=next.getRGB(x,y))changes++;
   }
   max=Math.max(max,changes);
  }
  if(max<80)throw new AssertionError("Vacation scene stopped: "+max);
  System.out.println("Verified vacation animation on emulator: "+max+" pixels changed");
 }
}

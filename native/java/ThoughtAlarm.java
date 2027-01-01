package kr.humanos.study.orbit36;
import android.app.*;
import android.content.*;
// Cancel reminders scheduled by earlier releases, even before the first launch.
public final class ThoughtAlarm extends BroadcastReceiver {
 static void update(Context c){
  AlarmManager manager=c.getSystemService(AlarmManager.class);
  for(int slot=0;slot<14;slot++){
   PendingIntent pending=PendingIntent.getBroadcast(c,21400+slot,new Intent(c,ThoughtAlarm.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_NO_CREATE);
   if(pending!=null)manager.cancel(pending);
  }
  c.getSystemService(NotificationManager.class).cancel(21400);
 }
 public void onReceive(Context c,Intent e){update(c);}
}

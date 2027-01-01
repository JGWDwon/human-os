package kr.humanos.study.orbit36;
import android.app.*;
import android.content.*;
import android.os.Build;
public final class FocusAlarm extends BroadcastReceiver {
 static final String CHANNEL="focus37";
 static android.net.Uri sound(Context c){return android.net.Uri.parse("android.resource://"+c.getPackageName()+"/raw/bell2");}
 static void chime(Context c,long due){
  if(c.getSharedPreferences("orbit",0).getLong("notified",0)==due||System.currentTimeMillis()-due>60000)return;
  try{android.media.RingtoneManager.getRingtone(c,sound(c)).play();}catch(Exception ignored){}
 }
 static PendingIntent target(Context c){
  return PendingIntent.getBroadcast(c,36,new Intent(c,FocusAlarm.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static void schedule(Context c,long end){
  try{
   NotificationManager n=c.getSystemService(NotificationManager.class);
   AlarmManager a=c.getSystemService(AlarmManager.class);
   if(end==0){a.cancel(target(c));n.cancel(36);return;}
   NotificationChannel channel=new NotificationChannel(CHANNEL,"집중 종료",NotificationManager.IMPORTANCE_HIGH);
   channel.setSound(sound(c),new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).build());
   n.createNotificationChannel(channel);
   if(!n.areNotificationsEnabled())return;
   if(Build.VERSION.SDK_INT<31||a.canScheduleExactAlarms())a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,end,target(c));
   else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,end,target(c));
  }catch(RuntimeException ignored){}
 }
 public void onReceive(Context c,Intent intent){
  SharedPreferences p=c.getSharedPreferences("orbit",0);long end=p.getLong("end",0);
  if(end==0||end>System.currentTimeMillis()||Study.visible)return;
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(!n.areNotificationsEnabled())return;
  PendingIntent back=PendingIntent.getActivity(c,36,new Intent(c,Study.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
  try{n.notify(36,new Notification.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("집중 완료").setContentText("누르면 공부하던 화면으로 돌아가요.").setContentIntent(back).setAutoCancel(true).build());p.edit().putLong("notified",end).apply();}catch(SecurityException ignored){}
 }
}

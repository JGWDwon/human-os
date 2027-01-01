package kr.humanos.study.orbit36;
import android.app.*;
import android.content.*;
import java.time.*;
import java.util.Random;
public final class ThoughtAlarm extends BroadcastReceiver {
 static final String ACTION="kr.humanos.study.orbit36.OPEN_GUIDE";
 static void update(Context c){
  SharedPreferences p=c.getSharedPreferences("orbit",0);
  AlarmManager manager=c.getSystemService(AlarmManager.class);
  Random random=new Random();LocalDate today=LocalDate.now();
  for(int i=0;i<14;i++){
   LocalDate d=today.plusDays(i/2);
   int slot=(d.getDayOfWeek().getValue()%7)*2+i%2;
   PendingIntent pending=PendingIntent.getBroadcast(c,21400+slot,new Intent(c,ThoughtAlarm.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
   manager.cancel(pending);
   if(!p.getBoolean("guideReminder",false))continue;
   int begin=i%2==0?540:840,span=i%2==0?180:360;
   int minute=p.getInt("window"+slot,-1);
   if(!d.toString().equals(p.getString("day"+slot,""))||minute<begin||minute>=begin+span){
    minute=begin+random.nextInt(span);p.edit().putString("day"+slot,d.toString()).putInt("window"+slot,minute).apply();
   }
   long when=d.atStartOfDay().plusMinutes(minute).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
   if(when<System.currentTimeMillis())when+=604800000L;
   manager.setInexactRepeating(AlarmManager.RTC_WAKEUP,when,604800000L,pending);
  }
 }
 public void onReceive(Context c,Intent event){
  if(!c.getSharedPreferences("orbit",0).getBoolean("guideReminder",false))return;
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(!n.areNotificationsEnabled())return;
  n.createNotificationChannel(new NotificationChannel("guide38","생각 정리",NotificationManager.IMPORTANCE_DEFAULT));
  PendingIntent open=PendingIntent.getActivity(c,21400,new Intent(c,Study.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  try{n.notify(21400,new Notification.Builder(c,"guide38").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("혹시 생각이 많지 않나요?").setContentText("잠깐 가이드를 확인하고 하던 일로 돌아가요.").setContentIntent(open).setAutoCancel(true).build());}catch(SecurityException ignored){}
 }
}

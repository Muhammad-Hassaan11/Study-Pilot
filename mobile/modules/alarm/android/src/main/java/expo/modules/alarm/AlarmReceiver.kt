package expo.modules.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Fires at the due time and posts the insistent notification, which rings until Stop or Snooze. A tap opens the alarm screen, which also has Mark done.
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: return
    val alarm = AlarmScheduler.find(context, id) ?: return
    AlarmScheduler.remove(context, id)
    AlarmScheduler.ring(context, alarm)
  }
}

package expo.modules.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// Stop cancels the notification (which silences it); Snooze does the same and rings again in 10 minutes.
class AlarmActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ID) ?: return
    val action = intent.action ?: return
    if (action.startsWith(AlarmScheduler.ACTION_SNOOZE)) AlarmScheduler.snooze(context, id, intent.getStringExtra("title") ?: "Deadline")
    else AlarmScheduler.cancelNotification(context, id)
  }
}

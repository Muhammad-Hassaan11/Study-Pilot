package expo.modules.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

// AlarmManager forgets alarms on reboot and app update; arm the stored ones again.
class AlarmBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
      "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED" -> AlarmScheduler.rearm(context)
    }
  }
}

package expo.modules.alarm

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Deadline alarms (spec 035): JS hands over the full wanted list; native keeps it, arms it and rings it.
class AlarmModule : Module() {
  private val context get() = appContext.reactContext ?: throw CodedException("No React context")

  override fun definition() = ModuleDefinition {
    Name("DeadlineAlarm")

    Function("canScheduleExact") { AlarmScheduler.canExact(context) }

    Function("openExactSetting") {
      val c = context
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + c.packageName))
      else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.packageName))
      c.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    AsyncFunction("sync") { alarms: List<Map<String, Any?>>, ringable: List<String> ->
      val c = context
      AlarmScheduler.ensureChannel(c)
      val wanted = alarms.mapNotNull { m ->
        val id = m["id"] as? String ?: return@mapNotNull null
        val at = (m["at"] as? Number)?.toLong() ?: return@mapNotNull null
        Alarm(id, at, (m["title"] as? String) ?: "Deadline")
      }
      AlarmScheduler.sync(c, wanted, ringable.toSet())
      wanted.size
    }

    AsyncFunction("cancelAll") { AlarmScheduler.cancelAll(context) }

    // The alarm screen (spec 035): silence, snooze, and the title kept from when it started ringing.
    AsyncFunction("stop") { id: String -> AlarmScheduler.cancelNotification(context, id) }
    AsyncFunction("snooze") { id: String, title: String -> AlarmScheduler.snooze(context, id, title) }
    Function("ringingTitle") { id: String -> AlarmScheduler.ringingTitle(context, id) }
  }
}

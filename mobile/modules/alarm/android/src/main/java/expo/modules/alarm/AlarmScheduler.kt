package expo.modules.alarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject

// Deadline alarms (spec 035). Alarms live in the module's own SharedPreferences so they survive reboot and updates.
data class Alarm(val id: String, val at: Long, val title: String, val snooze: Boolean = false)

object AlarmScheduler {
  const val CHANNEL = "deadline-alarms"
  const val EXTRA_ID = "alarm_id"
  const val ACTION_STOP = "expo.modules.alarm.STOP"
  const val ACTION_SNOOZE = "expo.modules.alarm.SNOOZE"
  const val SNOOZE_MS = 10 * 60 * 1000L
  private const val PREFS = "studypilot_deadline_alarms"
  private const val SNOOZE_SUFFIX = "#snooze"
  private const val RINGING = "studypilot_deadline_alarms_ringing"

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  // Notifications showing now (deadline id -> title), so a later sync can silence one whose deadline is done or gone.
  private fun ringing(c: Context) = c.getSharedPreferences(RINGING, Context.MODE_PRIVATE)
  fun ringingTitle(c: Context, id: String): String? = ringing(c).getString(baseId(id), null)

  fun stored(c: Context): List<Alarm> = prefs(c).all.mapNotNull { (_, v) ->
    try {
      val o = JSONObject(v as String)
      Alarm(o.getString("id"), o.getLong("at"), o.getString("title"), o.optBoolean("snooze"))
    } catch (_: Exception) { null }
  }

  private fun save(c: Context, a: Alarm) {
    val o = JSONObject().put("id", a.id).put("at", a.at).put("title", a.title).put("snooze", a.snooze)
    prefs(c).edit().putString(a.id, o.toString()).apply()
  }

  fun remove(c: Context, id: String) { prefs(c).edit().remove(id).apply() }
  fun find(c: Context, id: String) = stored(c).firstOrNull { it.id == id }
  fun baseId(id: String) = id.removeSuffix(SNOOZE_SUFFIX)

  fun canExact(c: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    return (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
  }

  private fun firePending(c: Context, id: String, create: Boolean): PendingIntent? {
    val intent = Intent(c, AlarmReceiver::class.java).setAction("expo.modules.alarm.FIRE:$id").putExtra(EXTRA_ID, id)
    val flags = PendingIntent.FLAG_IMMUTABLE or (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE)
    return PendingIntent.getBroadcast(c, id.hashCode(), intent, flags)
  }

  fun openPending(c: Context, deadlineId: String, screen: String = "deadline-editor"): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("studypilot://$screen?id=" + Uri.encode(deadlineId)))
      .setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(c, deadlineId.hashCode(), intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun arm(c: Context, a: Alarm) {
    val manager = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pi = firePending(c, a.id, true) ?: return
    try {
      if (canExact(c)) manager.setAlarmClock(AlarmManager.AlarmClockInfo(a.at, openPending(c, baseId(a.id))), pi)
      else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a.at, pi)
    } catch (_: SecurityException) {
      manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, a.at, pi)
    }
  }

  private fun disarm(c: Context, id: String) {
    val pi = firePending(c, id, false) ?: return
    (c.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pi)
    pi.cancel()
  }

  // Makes the scheduled set match `wanted`. `ringable` holds the deadlines that may still ring (pending, switch on):
  // a snooze, or a notification ringing now, survives only while its deadline is in it.
  fun sync(c: Context, wanted: List<Alarm>, ringable: Set<String>) {
    val ids = wanted.map { it.id }.toSet()
    for (old in stored(c)) {
      val keep = if (old.snooze) ringable.contains(baseId(old.id)) else wanted.any { it.id == old.id && it.at == old.at && it.title == old.title }
      if (!keep) { disarm(c, old.id); remove(c, old.id) }
    }
    for (id in ringing(c).all.keys) if (!ringable.contains(id)) cancelNotification(c, id)
    val existing = stored(c).map { it.id }.toSet()
    for (a in wanted) if (!existing.contains(a.id)) { save(c, a); arm(c, a) }
  }

  fun cancelAll(c: Context) {
    for (old in stored(c)) { disarm(c, old.id); cancelNotification(c, old.id) }
    for (id in ringing(c).all.keys) cancelNotification(c, id)
    prefs(c).edit().clear().apply()
  }

  // After boot, an update or a permission change: arm everything again. Missed by < 1 hour → ring now.
  fun rearm(c: Context) {
    val now = System.currentTimeMillis()
    for (a in stored(c)) {
      when {
        a.at > now -> arm(c, a)
        now - a.at < 60 * 60 * 1000L -> { remove(c, a.id); ring(c, a) }
        else -> remove(c, a.id)
      }
    }
  }

  fun snooze(c: Context, id: String, title: String) {
    cancelNotification(c, id)
    val a = Alarm(baseId(id) + SNOOZE_SUFFIX, System.currentTimeMillis() + SNOOZE_MS, title, true)
    save(c, a); arm(c, a)
  }

  fun notificationId(id: String) = baseId(id).hashCode()
  fun cancelNotification(c: Context, id: String) {
    (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(notificationId(id))
    ringing(c).edit().remove(baseId(id)).apply()
  }

  fun ensureChannel(c: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val channel = NotificationChannel(CHANNEL, "Deadline alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings at a deadline's due time until you stop it"
      val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 600, 800)
      lockscreenVisibility = Notification.VISIBILITY_PRIVATE
    }
    nm.createNotificationChannel(channel)
  }

  private fun action(c: Context, act: String, id: String, title: String): PendingIntent {
    val intent = Intent(c, AlarmActionReceiver::class.java).setAction("$act:$id").putExtra(EXTRA_ID, id).putExtra("title", title)
    return PendingIntent.getBroadcast(c, (act + id).hashCode(), intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  @Suppress("DEPRECATION")
  private fun builder(c: Context) =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(c, CHANNEL) else Notification.Builder(c)

  @Suppress("DEPRECATION")
  fun ring(c: Context, a: Alarm) {
    val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !nm.areNotificationsEnabled()) return
    ensureChannel(c)
    val icon = c.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_lock_idle_alarm
    val publicVersion = builder(c).setSmallIcon(icon).setContentTitle("Kaivo").setContentText("A deadline is due").build()
    val b = builder(c)
      .setSmallIcon(icon)
      .setContentTitle(a.title)
      .setContentText("Due now")
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setPublicVersion(publicVersion)
      .setOngoing(true)
      .setAutoCancel(false) // a tap opens the alarm screen; it keeps ringing until Stop or Snooze here, or an action on that screen
      .setContentIntent(openPending(c, baseId(a.id), "alarm"))
      .addAction(Notification.Action.Builder(null, "Stop", action(c, ACTION_STOP, a.id, a.title)).build())
      .addAction(Notification.Action.Builder(null, "Snooze 10 min", action(c, ACTION_SNOOZE, a.id, a.title)).build())
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      b.setPriority(Notification.PRIORITY_MAX)
      b.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
    }
    val n = b.build()
    n.flags = n.flags or Notification.FLAG_INSISTENT
    try { nm.notify(notificationId(a.id), n); ringing(c).edit().putString(baseId(a.id), a.title).apply() } catch (_: SecurityException) { }
  }
}

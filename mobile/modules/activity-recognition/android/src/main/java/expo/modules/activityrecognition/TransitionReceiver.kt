package expo.modules.activityrecognition

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionResult
import com.google.android.gms.location.DetectedActivity
import org.json.JSONArray
import org.json.JSONObject

// Receives Transition API broadcasts. Every transition is stored in SharedPreferences first (JS may not be
// running), then the live module, if any, is told so JS can drain. Nothing leaves the device.
class TransitionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (!ActivityTransitionResult.hasResult(intent)) return
    val result = ActivityTransitionResult.extractResult(intent) ?: return
    val nowWall = System.currentTimeMillis()
    val nowElapsed = SystemClock.elapsedRealtime()
    val items = result.transitionEvents.mapNotNull { e ->
      val type = when (e.activityType) {
        DetectedActivity.WALKING -> "WALKING"
        DetectedActivity.RUNNING -> "RUNNING"
        DetectedActivity.ON_BICYCLE -> "ON_BICYCLE"
        else -> null
      } ?: return@mapNotNull null
      val elapsedMs = e.elapsedRealTimeNanos / 1_000_000L
      JSONObject()
        .put("type", type)
        .put("transition", if (e.transitionType == ActivityTransition.ACTIVITY_TRANSITION_ENTER) "enter" else "exit")
        .put("elapsedRealtimeMs", elapsedMs)
        .put("wallTimeMs", nowWall - (nowElapsed - elapsedMs))
    }
    if (items.isEmpty()) return
    Store.append(context, items)
    items.forEach { ActivityRecognitionModule.notify(it) }
  }
}

internal object Store {
  private const val PREFS = "kaivo.activity-recognition"
  private const val KEY = "pending"
  private const val MAX = 500

  @Synchronized
  fun append(context: Context, items: List<JSONObject>) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = try { JSONArray(prefs.getString(KEY, "[]")) } catch (_: Exception) { JSONArray() }
    items.forEach { list.put(it) }
    val start = maxOf(0, list.length() - MAX)
    val trimmed = JSONArray()
    for (i in start until list.length()) trimmed.put(list.get(i))
    prefs.edit().putString(KEY, trimmed.toString()).apply()
  }

  @Synchronized
  fun drain(context: Context): List<Map<String, Any>> {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = try { JSONArray(prefs.getString(KEY, "[]")) } catch (_: Exception) { JSONArray() }
    prefs.edit().putString(KEY, "[]").apply()
    val out = mutableListOf<Map<String, Any>>()
    for (i in 0 until list.length()) {
      val o = list.optJSONObject(i) ?: continue
      out.add(toMap(o))
    }
    return out
  }

  fun toMap(o: JSONObject): Map<String, Any> = mapOf(
    "type" to o.optString("type"),
    "transition" to o.optString("transition"),
    "elapsedRealtimeMs" to o.optLong("elapsedRealtimeMs").toDouble(),
    "wallTimeMs" to o.optLong("wallTimeMs").toDouble()
  )
}

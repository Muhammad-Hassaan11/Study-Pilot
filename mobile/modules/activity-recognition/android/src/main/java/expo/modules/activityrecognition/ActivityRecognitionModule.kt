package expo.modules.activityrecognition

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionRequest
import com.google.android.gms.location.DetectedActivity
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.lang.ref.WeakReference

// Activity auto-detect (spec 029 REQ-ACT-001..003). Transition API for WALKING, RUNNING and ON_BICYCLE.
// Functions: isAvailable(), start(), stop(), drainPending(). Event: onTransition.
class ActivityRecognitionModule : Module() {
  companion object {
    private var live: WeakReference<ActivityRecognitionModule>? = null
    fun notify(o: JSONObject) {
      val m = live?.get() ?: return
      try { m.sendEvent("onTransition", Store.toMap(o)) } catch (_: Exception) { }
    }
  }

  private val context: Context?
    get() = appContext.reactContext?.applicationContext

  private fun pendingIntent(ctx: Context, create: Boolean = true): PendingIntent? {
    val intent = Intent(ctx, TransitionReceiver::class.java).setPackage(ctx.packageName)
    // Play services writes the result into the intent, so it must be mutable on API 31+.
    val flags = (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE) or
      (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0)
    return PendingIntent.getBroadcast(ctx, 4029, intent, flags)
  }

  private fun permitted(ctx: Context) = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
    ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

  override fun definition() = ModuleDefinition {
    Name("ActivityRecognition")
    Events("onTransition")

    OnCreate { live = WeakReference(this@ActivityRecognitionModule) }
    OnDestroy { if (live?.get() === this@ActivityRecognitionModule) live = null }

    Function("isAvailable") {
      val ctx = context ?: return@Function false
      GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(ctx) == ConnectionResult.SUCCESS
    }

    AsyncFunction("start") { promise: Promise ->
      val ctx = context
      if (ctx == null) { promise.reject(CodedException("No React context")); return@AsyncFunction }
      if (!permitted(ctx)) { promise.reject(CodedException("Activity recognition permission not granted")); return@AsyncFunction }
      val transitions = listOf(DetectedActivity.WALKING, DetectedActivity.RUNNING, DetectedActivity.ON_BICYCLE).flatMap { type ->
        listOf(ActivityTransition.ACTIVITY_TRANSITION_ENTER, ActivityTransition.ACTIVITY_TRANSITION_EXIT).map { t ->
          ActivityTransition.Builder().setActivityType(type).setActivityTransition(t).build()
        }
      }
      try {
        ActivityRecognition.getClient(ctx)
          .requestActivityTransitionUpdates(ActivityTransitionRequest(transitions), pendingIntent(ctx)!!)
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener { e -> promise.reject(CodedException("Could not start activity recognition", e)) }
      } catch (e: SecurityException) {
        promise.reject(CodedException("Activity recognition permission not granted", e))
      }
    }

    AsyncFunction("stop") { promise: Promise ->
      val ctx = context
      if (ctx == null) { promise.resolve(false); return@AsyncFunction }
      try {
        val pi = pendingIntent(ctx, create = false)
        if (pi == null) { promise.resolve(false); return@AsyncFunction }
        ActivityRecognition.getClient(ctx).removeActivityTransitionUpdates(pi)
          .addOnCompleteListener { pi.cancel(); promise.resolve(true) }
      } catch (e: SecurityException) {
        promise.resolve(false)
      }
    }

    Function("drainPending") {
      val ctx = context ?: return@Function emptyList<Map<String, Any>>()
      Store.drain(ctx)
    }
  }
}

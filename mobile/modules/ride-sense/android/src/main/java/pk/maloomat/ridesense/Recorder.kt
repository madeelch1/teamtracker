package pk.maloomat.ridesense

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.content.ContextCompat
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionRequest
import com.google.android.gms.location.DetectedActivity
import java.util.TimeZone

/** What JavaScript is told: positions, logs, and duty that started by itself. */
internal object Recorder {
  val fixes = Outbox<Map<String, Any?>>()
  val logs = Outbox<Map<String, Any?>>(limit = 300)
  private var startingAt: Long? = null
  private var awake: PowerManager.WakeLock? = null

  fun zoneMs(now: Long) = TimeZone.getDefault().getOffset(now).toLong()

  fun log(kind: String, detail: Map<String, Any?> = emptyMap(), at: Long = System.currentTimeMillis()) =
    logs.add(mapOf("at" to at.toDouble(), "kind" to kind, "detail" to detail))

  /**
   * Has JavaScript collect what is waiting, and starts it when Android started the app only for the recording.
   * It runs as a task of React Native, because without one its timers stand still while the screen is off.
   */
  fun ring(context: Context) {
    stayAwake(context)
    Handler(Looper.getMainLooper()).post {
      try {
        val host = (context.applicationContext as ReactApplication).reactHost ?: return@post
        val running = host.currentReactContext
        if (running != null) return@post collect(running)
        val now = SystemClock.elapsedRealtime()
        if (now - (startingAt ?: -START_AGAIN_MS) < START_AGAIN_MS) return@post
        startingAt = now
        host.addReactInstanceEventListener(object : ReactInstanceEventListener {
          override fun onReactContextInitialized(context: ReactContext) {
            startingAt = null
            host.removeReactInstanceEventListener(this)
            collect(context)
          }
        })
        host.start()
      } catch (e: Exception) {
        startingAt = null
        log("fault", mapOf("in" to "ring", "what" to e.javaClass.simpleName))
      }
    }
  }

  private fun collect(running: ReactContext) {
    try {
      HeadlessJsTaskContext.getInstance(running).startTask(HeadlessJsTaskConfig(TASK, WritableNativeMap(), AWAKE_MS, true))
    } catch (e: Exception) { // The app is just closing. The next ring tries again.
      log("fault", mapOf("in" to "collect", "what" to e.javaClass.simpleName))
    }
  }

  @SuppressLint("WakelockTimeout") // It has one
  @Synchronized
  private fun stayAwake(context: Context) {
    val lock = awake ?: (context.getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TeamTracker:saving").apply { setReferenceCounted(false) }.also { awake = it }
    lock.acquire(AWAKE_MS)
  }

  /** JavaScript has saved and sent everything, so the phone may sleep. */
  @Synchronized
  fun rest() {
    awake?.let { if (it.isHeld) it.release() }
  }

  fun has(context: Context, permission: String) =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
  fun mayUseLocationAlways(context: Context) = has(context, Manifest.permission.ACCESS_FINE_LOCATION) &&
    (Build.VERSION.SDK_INT < 29 || has(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION))
  fun mayFeelActivity(context: Context) = Build.VERSION.SDK_INT < 29 || has(context, Manifest.permission.ACTIVITY_RECOGNITION)

  /** Asks Android to tell us when the rider begins to drive, walk or stand. Uses little battery: the phone does this anyway. */
  @SuppressLint("MissingPermission") // Checked first
  fun watchActivity(context: Context) {
    val client = ActivityRecognition.getClient(context)
    val intent = PendingIntent.getBroadcast(
      context, 1, Intent(context, WakeReceiver::class.java).setAction(WakeReceiver.ACTIVITY),
      PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0,
    )
    if (!mayFeelActivity(context)) return
    val memory = Memory(context)
    if (!memory.selfStarts && !memory.working) {
      client.removeActivityTransitionUpdates(intent)
      return
    }
    val kinds = listOf(DetectedActivity.IN_VEHICLE, DetectedActivity.WALKING, DetectedActivity.RUNNING, DetectedActivity.ON_BICYCLE, DetectedActivity.STILL)
    val enters = kinds.map {
      ActivityTransition.Builder().setActivityType(it).setActivityTransition(ActivityTransition.ACTIVITY_TRANSITION_ENTER).build()
    }
    client.requestActivityTransitionUpdates(ActivityTransitionRequest(enters), intent)
      .addOnFailureListener { log("fault", mapOf("in" to "activity", "what" to it.javaClass.simpleName)) }
  }

  fun logBattery(context: Context, parked: Boolean) {
    val battery = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return
    log("battery", mapOf(
      "percent" to battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY),
      "charging" to battery.isCharging, "parked" to parked,
    ))
  }

  /** Why Android stopped the app before, such as 3 for too little memory or 10 for stopped by the user. */
  fun logStops(context: Context) {
    if (Build.VERSION.SDK_INT < 30) return
    val memory = Memory(context)
    val stops = (context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)
      ?.getHistoricalProcessExitReasons(context.packageName, 0, 10).orEmpty().filter { it.timestamp > memory.stopsReadAt }
    if (stops.isEmpty()) return
    memory.stopsReadAt = stops.maxOf { it.timestamp }
    for (s in stops) log("stopped", mapOf("when" to s.timestamp.toDouble(), "reason" to s.reason, "status" to s.status, "importance" to s.importance))
  }

  private const val TASK = "ride"
  private const val START_AGAIN_MS = 60_000L
  private const val AWAKE_MS = 30_000L // an upload gives up after 20
}

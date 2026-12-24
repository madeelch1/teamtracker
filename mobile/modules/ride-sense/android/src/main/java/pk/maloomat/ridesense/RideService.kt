package pk.maloomat.ridesense

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorManager
import android.hardware.TriggerEvent
import android.hardware.TriggerEventListener
import android.location.Location
import android.os.Build
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority

/** Records while on duty, with a notice the rider can see. Goes on when the app is swiped away. */
class RideService : Service() {
  private val pace = Pace()
  private var askedParked: Boolean? = null
  private var batteryLoggedAt = 0L
  private val gps by lazy { LocationServices.getFusedLocationProviderClient(this) }
  private val sensors by lazy { getSystemService(Context.SENSOR_SERVICE) as? SensorManager }
  private val motion by lazy { sensors?.getDefaultSensor(Sensor.TYPE_SIGNIFICANT_MOTION) }

  private val positions = object : LocationCallback() {
    override fun onLocationResult(result: LocationResult) = receive(result.locations)
  }
  private val moved = object : TriggerEventListener() {
    override fun onTrigger(event: TriggerEvent?) {
      pace.wake()
      follow()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val memory = Memory(this)
    try {
      ServiceCompat.startForeground(
        this, NOTICE, notice(this, memory.selfStartedAt != null),
        if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0,
      )
    } catch (e: Exception) { // Android refuses when the rider took the permission back
      Recorder.log("fault", mapOf("in" to "service", "what" to e.javaClass.simpleName))
      stopSelf()
      return START_NOT_STICKY
    }
    if (intent?.action == END) {
      Recorder.endAsked = true
      Recorder.ring(this)
      return START_STICKY
    }
    if (!memory.working) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (askedParked == null) {
      Recorder.log("recording", mapOf("by" to (intent?.getStringExtra(BY) ?: "android")))
      Senses.start(this)
      Recorder.watchActivity(this)
      follow()
    }
    Recorder.ring(this)
    return START_STICKY // Android starts it again if it had to stop it
  }

  /** Asks for positions often while moving, and about once a minute while parked. */
  @SuppressLint("MissingPermission") // The service cannot run without it, and a refusal is caught
  private fun follow() {
    if (askedParked == pace.parked) return
    val parked = pace.parked
    if (askedParked != null) Recorder.log("pace", mapOf("parked" to parked))
    askedParked = parked
    val sensor = motion
    val every = if (!parked) MOVING_MS else if (sensor != null) PARKED_MS else PARKED_BLIND_MS
    val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, every).setMinUpdateIntervalMillis(MOVING_MS).build()
    try {
      gps.requestLocationUpdates(request, positions, Looper.getMainLooper())
        .addOnFailureListener { Recorder.log("fault", mapOf("in" to "gps", "what" to it.javaClass.simpleName)) }
      if (sensor != null) if (parked) sensors?.requestTriggerSensor(moved, sensor) else sensors?.cancelTriggerSensor(moved, sensor)
    } catch (e: SecurityException) {
      Recorder.log("fault", mapOf("in" to "gps", "what" to "permission"))
    }
  }

  private fun receive(locations: List<Location>) {
    val memory = Memory(this)
    if (!memory.working) return
    var kept = false
    for (l in locations.sortedBy { it.time }) {
      val spot = Spot(l.time, l.latitude, l.longitude, l.speed.takeIf { l.hasSpeed() }, l.bearing.takeIf { l.hasBearing() }, if (l.hasAccuracy()) l.accuracy else 0f)
      known[spot.at] = describe(l)
      for (s in pace.add(spot)) {
        Recorder.fixes.add(known.remove(s.at) ?: continue)
        kept = true
      }
      known.keys.removeAll { it < spot.at }
    }
    follow()
    val now = System.currentTimeMillis()
    if (now - batteryLoggedAt >= BATTERY_MS || now < batteryLoggedAt) {
      batteryLoggedAt = now
      Recorder.logBattery(this, pace.parked)
    }
    // Duty that started by itself also ends by itself, so nobody is followed home after work.
    if (memory.selfStartedAt != null && pace.parked && memory.hours.start(now, Recorder.zoneMs(now)) == null) {
      Recorder.endAsked = true
      kept = true
    }
    if (kept) Recorder.ring(this)
  }

  /** The newest positions, with what the phone felt. The one before a turn may still be needed. */
  private val known = HashMap<Long, Map<String, Any?>>()

  private fun describe(l: Location): Map<String, Any?> {
    val madeAt = l.elapsedRealtimeNanos / 1_000_000
    // Android may hand over old positions. What the phone feels now does not belong to them.
    val feels = if (SystemClock.elapsedRealtime() - madeAt <= JUST_NOW_MS) Senses.read(this)
      else mapOf("cadence" to null, "shake" to null, "satellites" to null, "charging" to null)
    @Suppress("DEPRECATION") val mocked = if (Build.VERSION.SDK_INT >= 31) l.isMock else l.isFromMockProvider
    return mapOf(
      "lat" to l.latitude, "lng" to l.longitude, "recordedAt" to l.time.toDouble(),
      "accuracy" to l.accuracy.toDouble().takeIf { l.hasAccuracy() }, "speed" to l.speed.toDouble().takeIf { l.hasSpeed() },
      "mocked" to mocked, "sense" to feels + Senses.counter(this, madeAt),
    )
  }

  override fun onDestroy() {
    gps.removeLocationUpdates(positions)
    motion?.let { sensors?.cancelTriggerSensor(moved, it) }
    Senses.stop(this)
    super.onDestroy()
  }

  companion object {
    private const val NOTICE = 4120
    private const val END = "pk.maloomat.ridesense.END"
    private const val BY = "by"
    private const val MOVING_MS = 2_000L
    private const val PARKED_MS = 60_000L
    private const val PARKED_BLIND_MS = 15_000L // no sensor to wake the GPS, so it must look more often
    private const val JUST_NOW_MS = 5_000L
    private const val BATTERY_MS = 15 * 60_000L

    /** by: rider, driving or restart. False when Android refuses. */
    internal fun begin(context: Context, by: String): Boolean = try {
      ContextCompat.startForegroundService(context, Intent(context, RideService::class.java).putExtra(BY, by))
      true
    } catch (e: Exception) {
      Recorder.log("fault", mapOf("in" to "begin", "by" to by, "what" to e.javaClass.simpleName))
      false
    }

    internal fun end(context: Context) {
      context.stopService(Intent(context, RideService::class.java))
    }

    private fun build(context: Context, channel: String, name: String, importance: Int): NotificationCompat.Builder {
      if (Build.VERSION.SDK_INT >= 26)
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(channel, name, importance))
      // The same picture as before, which the Expo plugin puts there
      @SuppressLint("DiscouragedApi")
      val icon = context.resources.getIdentifier("location_foreground_service_icon", "drawable", context.packageName)
      val open = context.packageManager.getLaunchIntentForPackage(context.packageName)
      return NotificationCompat.Builder(context, channel)
        .setSmallIcon(if (icon != 0) icon else context.applicationInfo.icon)
        .setColor(0xFF0B7A43.toInt())
        .setContentIntent(open?.let { PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE) })
        .setOnlyAlertOnce(true)
    }

    private fun notice(context: Context, bySelf: Boolean): Notification {
      if (!bySelf) return build(context, "duty", "On duty", NotificationManager.IMPORTANCE_LOW)
        .setContentTitle("Team Tracker").setContentText("On duty. Recording your location.").setOngoing(true).build()
      val end = PendingIntent.getService(
        context, 2, Intent(context, RideService::class.java).setAction(END), PendingIntent.FLAG_IMMUTABLE,
      )
      return build(context, "started", "Duty started by itself", NotificationManager.IMPORTANCE_DEFAULT)
        .setContentTitle("Duty started because you're driving").setContentText("Recording your location.").setOngoing(true)
        .addAction(0, "End duty", end).build()
    }

    /** Asks the rider to open the app, when Android does not let recording go on by itself. */
    internal fun askToOpen(context: Context) {
      val notice = build(context, "started", "Duty started by itself", NotificationManager.IMPORTANCE_DEFAULT)
        .setContentTitle("Recording has stopped").setContentText("Open Team Tracker to continue your duty.").setAutoCancel(true).build()
      context.getSystemService(NotificationManager::class.java).notify(NOTICE + 1, notice)
    }
  }
}

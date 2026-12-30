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
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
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
  private val route = Route()
  private val gpsPace = GpsPace()
  /** How often positions were asked for. Null: not yet, or Android refused. */
  private var askedEvery: Long? = null
  private var askedParked: Boolean? = null
  private var speed: Float? = null
  private var percent: Int? = null
  private var percentAt = 0L
  private var batteryLoggedAt = 0L
  private var rangAt = 0L
  /** Positions from before this belong to no duty, or to the one before. */
  private var since = 0L
  private var goodAt = 0L
  private val clock = Handler(Looper.getMainLooper())
  private val offWarning = OffWarning()
  private var isLocated = true
  private var looked = false
  private var awake: PowerManager.WakeLock? = null
  private val warnAgain = Runnable { Surroundings.look(this, goodAt) }
  private val check = object : Runnable {
    override fun run() {
      if (Memory(this@RideService).endAskedAt != null) Recorder.ring(this@RideService)
      if (askedEvery == null) follow() // Android refused before, so ask again
      val now = SystemClock.elapsedRealtime()
      // Indoors there may be no position to show that the phone is parked
      if (Memory(this@RideService).working) Surroundings.look(this@RideService, goodAt)
      if (Memory(this@RideService).working && logBattery()) Recorder.ring(this@RideService) // without positions nothing else tells the owner
      endIfOver(route.parked || now - goodAt >= QUIET_MS)
      clock.postDelayed(this, CHECK_MS)
    }
  }
  private val gps by lazy { LocationServices.getFusedLocationProviderClient(this) }
  private val sensors by lazy { getSystemService(Context.SENSOR_SERVICE) as? SensorManager }
  private val motion by lazy { sensors?.getDefaultSensor(Sensor.TYPE_SIGNIFICANT_MOTION) }

  private val positions = object : LocationCallback() {
    override fun onLocationResult(result: LocationResult) = receive(result.locations)
  }
  private val moved = object : TriggerEventListener() {
    override fun onTrigger(event: TriggerEvent?) {
      route.wake()
      follow()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val memory = Memory(this)
    if (intent?.action == END && memory.working) finish(memory) // first of all, so the tap counts even if Android refuses below
    try {
      ServiceCompat.startForeground(
        this, NOTICE, notice(this, memory.selfStartedAt != null, isLocated),
        if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0,
      )
    } catch (e: Exception) { // Android refuses when the rider took the permission back
      Recorder.log("fault", mapOf("in" to "service", "what" to e.javaClass.simpleName))
      if (intent?.getStringExtra(BY) == DRIVING) memory.forgetStart() // nothing was recorded, so there is no duty
      else if (memory.working) askToOpen(this)
      stopSelf()
      return START_NOT_STICKY
    }
    running = this
    if (!memory.working) {
      if (memory.endAskedAt == null) {
        stopSelf()
        return START_NOT_STICKY
      }
      clock.removeCallbacks(check)
      clock.post(check) // the app must still save that duty is over
      return START_STICKY
    }
    if (since == 0L) {
      since = SystemClock.elapsedRealtime()
      goodAt = since
      Recorder.watchActivity(this)
      clock.post(check)
    }
    Notices.clearReminder(this)
    Senses.start(this) // nothing happens when they run already
    Surroundings.start(this, intent?.getStringExtra(BY) ?: "android")
    if (askedEvery == null) {
      goodAt = SystemClock.elapsedRealtime() // the time off duty was not weak GPS
      follow()
    }
    Recorder.ring(this)
    return START_STICKY // Android starts it again if it had to stop it
  }

  /** Asks for positions every second or two while moving, and about once a minute while parked. */
  @SuppressLint("MissingPermission") // The service cannot run without it, and a refusal is caught
  private fun follow() {
    if (!Memory(this).working) return
    val parked = route.parked
    val sensor = motion
    val every = gpsPace.every(parked, speed, battery(), sensor != null, SystemClock.elapsedRealtime())
    if (askedEvery == every && askedParked == parked) return
    if (askedParked != null && askedParked != parked) Recorder.log("pace", mapOf("parked" to parked))
    askedEvery = every
    askedParked = parked
    val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, every).setMinUpdateIntervalMillis(minOf(every, GpsPace.MOVING_MS)).build()
    try {
      gps.requestLocationUpdates(request, positions, Looper.getMainLooper())
        .addOnFailureListener {
          askedEvery = null
          Recorder.log("fault", mapOf("in" to "gps", "what" to it.javaClass.simpleName))
        }
      if (sensor != null) if (parked) sensors?.requestTriggerSensor(moved, sensor) else sensors?.cancelTriggerSensor(moved, sensor)
    } catch (e: SecurityException) {
      askedEvery = null
      Recorder.log("fault", mapOf("in" to "gps", "what" to "permission"))
    }
  }

  /** Location was looked at. The rider hears it when it is off, because then there is no route. */
  private fun locatedNow(on: Boolean) {
    if (on && isLocated) { // nearly always, and with every position
      if (!looked) Notices.clearLocation(this) // from before Android stopped and started this service
      looked = true
      return
    }
    looked = true
    val memory = Memory(this)
    if (!memory.working) return
    val now = SystemClock.elapsedRealtime()
    if (on != isLocated) {
      isLocated = on
      getSystemService(NotificationManager::class.java).notify(NOTICE, notice(this, memory.selfStartedAt != null, on))
      Recorder.ring(this) // the owner hears it now, not with the next battery level
    }
    when (offWarning.step(!on, now)) {
      OffWarning.Say.LOUD -> Notices.locationOff(this)
      OffWarning.Say.BACK -> {
        Notices.locationBack(this)
        askedEvery = null
        follow()
      }
      OffWarning.Say.NOTHING -> {}
    }
    if (on) Alarms.lookNoMore(this) else Alarms.lookLater(this, BATTERY_MS)
    clock.removeCallbacks(warnAgain)
    val wait = offWarning.wait(now)
    if (wait == null) return letSleep()
    clock.postDelayed(warnAgain, wait)
    stayAwake(wait + 5_000) // or the phone sleeps through the next sound
  }

  private fun stayAwake(ms: Long) {
    val lock = awake ?: (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TeamTracker:warning").apply { setReferenceCounted(false) }.also { awake = it }
    lock.acquire(ms)
  }
  private fun letSleep() {
    awake?.let { if (it.isHeld) it.release() }
  }

  /** On a break and off duty nothing warns. */
  private fun calm() {
    offWarning.forget()
    isLocated = true
    clock.removeCallbacks(warnAgain)
    letSleep()
  }

  /** The level of the battery, read once a minute. */
  private fun battery(): Int? {
    val now = SystemClock.elapsedRealtime()
    if (percentAt == 0L || now - percentAt >= CHECK_MS) {
      percentAt = now
      percent = (getSystemService(Context.BATTERY_SERVICE) as? BatteryManager)
        ?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)?.takeIf { it in 0..100 }
    }
    return percent
  }

  private fun receive(locations: List<Location>) {
    val memory = Memory(this)
    if (!memory.working) return
    var kept = false
    for (l in locations.sortedBy { it.time }) {
      if (l.elapsedRealtimeNanos / 1_000_000 < since) continue
      val spot = Spot(l.time, l.latitude, l.longitude, l.speed.takeIf { l.hasSpeed() }, l.bearing.takeIf { l.hasBearing() }, if (l.hasAccuracy()) l.accuracy else 0f)
      known[spot.at] = describe(l)
      val now = route.add(spot, l.elapsedRealtimeNanos / 1_000_000, l.hasAccuracy())
      kept = save(now.spots) || kept
      for (d in now.drives) {
        // The clock of the phone may differ from that of its positions, so the log gets both
        Recorder.log("drive", mapOf(
          "what" to d.what, "before" to d.before, "after" to d.after, "rate" to d.rate, "degrees" to d.degrees,
          "gpsAt" to now.gpsAt(d).toDouble(),
        ), Senses.clockTime(d.at))
      }
      known.keys.removeAll { it < spot.at - KNOWN_MS }
      speed = spot.speed
      if (l.hasAccuracy() && l.accuracy <= 100) goodAt = SystemClock.elapsedRealtime()
    }
    follow()
    Surroundings.look(this, goodAt)
    logBattery()
    endIfOver(route.parked)
    // Without good positions too, so that logs go out and the rider hears about weak GPS
    if (kept || SystemClock.elapsedRealtime() - rangAt >= RING_MS) {
      rangAt = SystemClock.elapsedRealtime()
      Recorder.ring(this)
    }
  }

  /** Every 15 minutes. False when it is not time yet. */
  private fun logBattery(): Boolean {
    val now = System.currentTimeMillis()
    if (now >= batteryLoggedAt && now - batteryLoggedAt < BATTERY_MS) return false
    batteryLoggedAt = now
    Recorder.logBattery(this, route.parked)
    return true
  }

  private fun save(spots: List<Spot>): Boolean {
    val found = spots.mapNotNull { known.remove(it.at) }
    found.forEach(Recorder.fixes::add)
    return found.isNotEmpty()
  }

  private fun endIfOver(parked: Boolean) {
    val memory = Memory(this)
    val now = System.currentTimeMillis()
    if (endsDuty(memory.state(), parked, now, Recorder.zoneMs(now))) finish(memory)
  }

  /** Stops recording at once and remembers when, then has the app save it. */
  private fun finish(memory: Memory) {
    memory.end(System.currentTimeMillis())
    gps.removeLocationUpdates(positions)
    askedEvery = null
    askedParked = null
    route.stopped()
    quiet(this)
    Recorder.ring(this)
  }

  /** The newest positions, with what the phone felt. The one before a turn may still be needed. */
  private val known = HashMap<Long, Map<String, Any?>>()

  private fun describe(l: Location): Map<String, Any?> {
    val madeAt = l.elapsedRealtimeNanos / 1_000_000
    val feels = if (feelsNow(madeAt, SystemClock.elapsedRealtime())) Senses.read(this)
      else mapOf("cadence" to null, "shake" to null, "satellites" to null, "charging" to null)
    @Suppress("DEPRECATION") val mocked = if (Build.VERSION.SDK_INT >= 31) l.isMock else l.isFromMockProvider
    return mapOf(
      "lat" to l.latitude, "lng" to l.longitude, "recordedAt" to l.time.toDouble(),
      "accuracy" to l.accuracy.toDouble().takeIf { l.hasAccuracy() }, "speed" to l.speed.toDouble().takeIf { l.hasSpeed() },
      "mocked" to mocked, "sense" to feels + Senses.counter(this, madeAt),
    )
  }

  override fun onDestroy() {
    if (running === this) running = null
    clock.removeCallbacks(check)
    gps.removeLocationUpdates(positions)
    motion?.let { sensors?.cancelTriggerSensor(moved, it) }
    quiet(this)
    calm()
    super.onDestroy()
  }

  companion object {
    private const val NOTICE = 4120
    private const val END = "pk.maloomat.ridesense.END"
    private const val BY = "by"
    internal const val DRIVING = "driving"
    private const val CHECK_MS = 60_000L
    private const val QUIET_MS = 10 * 60_000L
    private const val RING_MS = 55_000L
    private const val KNOWN_MS = 60_000L
    @Volatile private var running: RideService? = null
    private const val BATTERY_MS = 15 * 60_000L

    /** by: rider, driving or restart. False when Android refuses. */
    internal fun begin(context: Context, by: String): Boolean = try {
      ContextCompat.startForegroundService(context, Intent(context, RideService::class.java).putExtra(BY, by))
      true
    } catch (e: Exception) {
      Recorder.log("fault", mapOf("in" to "begin", "by" to by, "what" to e.javaClass.simpleName))
      false
    }

    /** Nothing is felt on a break or off duty. What was felt until now is logged. */
    internal fun quiet(context: Context) {
      Senses.stop(context)
      Surroundings.stop(context)
      Alarms.lookNoMore(context)
      Notices.clearLocation(context)
      running?.let { it.clock.post { if (!Memory(it).working) it.calm() } }
    }

    internal fun located(on: Boolean) {
      running?.locatedNow(on)
    }

    /** Looks at everything now. An alarm woke the phone for it. */
    internal fun look() {
      running?.let {
        it.clock.removeCallbacks(it.check)
        it.clock.post(it.check)
      }
    }

    /** One that is only just starting sees by itself that duty is over. Stopping it too early would crash the app. */
    internal fun end() {
      running?.stopSelf()
    }

    internal fun build(context: Context, channel: String, name: String, importance: Int): NotificationCompat.Builder {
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

    private fun notice(context: Context, bySelf: Boolean, located: Boolean): Notification {
      val text = if (located) "Recording your location." else "Location is off. Your route is not being recorded."
      if (!bySelf) return build(context, "duty", "On duty", NotificationManager.IMPORTANCE_LOW)
        .setContentTitle("Team Tracker").setContentText("On duty. $text").setOngoing(true).build()
      val end = PendingIntent.getService(
        context, 2, Intent(context, RideService::class.java).setAction(END), PendingIntent.FLAG_IMMUTABLE,
      )
      return build(context, "started", "Duty started by itself", NotificationManager.IMPORTANCE_DEFAULT)
        .setContentTitle("Duty started because you're driving").setContentText(text).setOngoing(true)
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

package pk.maloomat.ridesense

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.GnssStatus
import android.location.LocationManager
import android.os.BatteryManager
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.provider.Settings
import kotlin.math.sqrt

/** What the phone feels while on duty: steps, charging, satellites, air pressure, hard braking, and a clock nobody can set. */
internal object Senses {
  private val rhythm = StepRhythm()
  private val brakes = Brakes()
  private val air = AirLog()
  private var thread: HandlerThread? = null
  private var turning = false
  private var satellites: Int? = null
  private var satellitesAt = 0L

  private val movement = object : SensorEventListener {
    override fun onSensorChanged(e: SensorEvent) {
      val at = e.timestamp / 1_000_000
      synchronized(rhythm) { rhythm.add(at, e.values[0], e.values[1], e.values[2]) }
      brakes.feel(at, e.values[0], e.values[1], e.values[2])
    }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }
  private val turns = object : SensorEventListener {
    override fun onSensorChanged(e: SensorEvent) =
      brakes.turn(e.timestamp / 1_000_000, sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]))
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }
  private val pressure = object : SensorEventListener {
    override fun onSensorChanged(e: SensorEvent) = synchronized(air) { log(air.add(e.timestamp / 1_000_000, e.values[0])) }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }
  private val sky = object : GnssStatus.Callback() {
    override fun onSatelliteStatusChanged(status: GnssStatus) = synchronized(rhythm) {
      satellites = (0 until status.satelliteCount).count { status.usedInFix(it) }
      satellitesAt = SystemClock.elapsedRealtime()
    }
  }

  /** Null for anything this phone cannot tell. */
  fun read(context: Context): Map<String, Any?> {
    val now = SystemClock.elapsedRealtime()
    return synchronized(rhythm) {
      val felt = rhythm.read(now)
      mapOf(
        "cadence" to felt?.cadence,
        "shake" to felt?.shake,
        "satellites" to satellites?.takeIf { now - satellitesAt < FRESH_MS },
        "charging" to (context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager)?.isCharging,
      )
    }
  }

  /** Milliseconds since the phone was switched on, and how many times it has been. */
  fun counter(context: Context, awakeMs: Long = SystemClock.elapsedRealtime()): Map<String, Any?> = mapOf(
    "awakeMs" to awakeMs.toDouble(),
    "boot" to Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1).takeIf { it >= 0 },
  )

  /**
   * The speed of a position. Logs what may have been hard braking, some seconds later.
   * time: when the position was made, by its own clock. The clock of the phone may differ from it, so the log gets both.
   */
  fun speed(at: Long, speed: Float?, time: Long) {
    if (speed != null) brakes.speed(at, speed)
    val b = brakes.take(SystemClock.elapsedRealtime()) ?: return
    Recorder.log("brake", mapOf(
      "by" to b.by, "before" to b.before, "after" to b.after, "peak" to b.peak, "jolt" to b.jolt, "turn" to b.turn, "shape" to b.shape,
      "gpsAt" to (time - (at - b.at)).toDouble(),
    ), clockTime(b.at))
  }

  /** The gyroscope takes more battery than the others, so it rests while parked. */
  @Synchronized
  fun moving(context: Context, yes: Boolean) {
    val worker = thread ?: return
    if (yes == turning) return
    val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return
    turning = yes
    if (!yes) return sensors.unregisterListener(turns)
    sensors.getDefaultSensor(Sensor.TYPE_GYROSCOPE)?.let { sensors.registerListener(turns, it, READING_US, TOGETHER_US, Handler(worker.looper)) }
  }

  private fun log(done: Air?) {
    if (done != null) Recorder.log("air", mapOf("hPa" to done.hPa), clockTime(done.at))
  }
  /** The time on the phone's clock when its counter was at `awakeMs`. */
  private fun clockTime(awakeMs: Long) = System.currentTimeMillis() - (SystemClock.elapsedRealtime() - awakeMs)

  @SuppressLint("MissingPermission") // The app starts this only after the rider allowed location. If not, it is caught.
  @Synchronized
  fun start(context: Context) {
    if (thread != null) return
    val worker = HandlerThread("RideSense").apply { start() }
    thread = worker
    val handler = Handler(worker.looper)
    val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    sensors?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let {
      // The sensor collects a few seconds by itself and hands them over together, which saves battery.
      sensors.registerListener(movement, it, READING_US, TOGETHER_US, handler)
    }
    sensors?.getDefaultSensor(Sensor.TYPE_PRESSURE)?.let { sensors.registerListener(pressure, it, AIR_US, AIR_TOGETHER_US, handler) }
    try {
      (context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager)?.registerGnssStatusCallback(sky, handler)
    } catch (_: SecurityException) {
      // Satellites stay unknown
    }
  }

  @Synchronized
  fun stop(context: Context) {
    val worker = thread ?: return
    thread = null
    val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    for (listener in listOf(movement, turns, pressure)) sensors?.unregisterListener(listener)
    turning = false
    (context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager)?.unregisterGnssStatusCallback(sky)
    worker.quitSafely()
    synchronized(air) { log(air.take()) }
    brakes.clear()
    synchronized(rhythm) {
      rhythm.clear()
      satellites = null
    }
  }

  private const val READING_US = 20_000 // 50 a second, so an engine is not mistaken for steps
  private const val TOGETHER_US = 2_000_000
  private const val AIR_US = 1_000_000
  private const val AIR_TOGETHER_US = 20_000_000
  private const val FRESH_MS = 15_000L
}

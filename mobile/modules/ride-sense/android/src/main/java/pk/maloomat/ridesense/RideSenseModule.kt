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
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * What the phone feels while on duty: steps, charging, satellites, and a clock nobody can set.
 * Asks for no permission of its own, and never sends raw readings to JavaScript.
 */
class RideSenseModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "The app is closing" }
  private val rhythm = StepRhythm()
  private var thread: HandlerThread? = null
  private var satellites: Int? = null
  private var satellitesAt = 0L

  private val movement = object : SensorEventListener {
    override fun onSensorChanged(e: SensorEvent) = synchronized(rhythm) {
      rhythm.add(e.timestamp / 1_000_000, e.values[0], e.values[1], e.values[2])
    }
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }
  private val sky = object : GnssStatus.Callback() {
    override fun onSatelliteStatusChanged(status: GnssStatus) = synchronized(rhythm) {
      satellites = (0 until status.satelliteCount).count { status.usedInFix(it) }
      satellitesAt = SystemClock.elapsedRealtime()
    }
  }

  override fun definition() = ModuleDefinition {
    Name("RideSense")

    /** Starts sensing if needed. Null for anything this phone cannot tell. */
    Function("read") {
      start()
      val now = SystemClock.elapsedRealtime()
      synchronized(rhythm) {
        val felt = rhythm.read(now)
        mapOf(
          "cadence" to felt?.cadence,
          "shake" to felt?.shake,
          "satellites" to satellites?.takeIf { now - satellitesAt < FRESH_MS },
          "charging" to (context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager)?.isCharging,
        ) + counter()
      }
    }

    /** Milliseconds since the phone was switched on, and how many times it has been. */
    Function("clock") { counter() }

    Function("stop") { stop() }

    /** True when Android may stop the app to save battery. */
    Function("isBatteryLimited") {
      (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isIgnoringBatteryOptimizations(context.packageName) == false
    }

    OnDestroy { stop() }
  }

  private fun counter(): Map<String, Any?> = mapOf(
    "awakeMs" to SystemClock.elapsedRealtime().toDouble(),
    "boot" to Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1).takeIf { it >= 0 },
  )

  @SuppressLint("MissingPermission") // The app starts this only after the rider allowed location. If not, it is caught.
  @Synchronized
  private fun start() {
    if (thread != null) return
    val worker = HandlerThread("RideSense").apply { start() }
    thread = worker
    val handler = Handler(worker.looper)
    val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
    sensors?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let {
      // The sensor collects a few seconds by itself and hands them over together, which saves battery.
      sensors.registerListener(movement, it, READING_US, TOGETHER_US, handler)
    }
    try {
      (context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager)?.registerGnssStatusCallback(sky, handler)
    } catch (_: SecurityException) {
      // Satellites stay unknown
    }
  }

  @Synchronized
  private fun stop() {
    val worker = thread ?: return
    thread = null
    (context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager)?.unregisterListener(movement)
    (context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager)?.unregisterGnssStatusCallback(sky)
    worker.quitSafely()
    synchronized(rhythm) {
      rhythm.clear()
      satellites = null
    }
  }

  private companion object {
    const val READING_US = 20_000 // 50 a second, so an engine is not mistaken for steps
    const val TOGETHER_US = 2_000_000
    const val FRESH_MS = 15_000L
  }
}

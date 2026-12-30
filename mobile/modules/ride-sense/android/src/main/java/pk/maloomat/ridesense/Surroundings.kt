package pk.maloomat.ridesense

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat

/** Logs what can explain missing positions, only while recording: a low battery, no internet, location switched off, weak GPS. */
internal object Surroundings {
  private val internet = Change<String>()
  private val location = Change<Boolean>()
  private val gps = Change<Boolean>()
  private var battery = LowBattery()
  private var network: ConnectivityManager.NetworkCallback? = null
  private var switched: BroadcastReceiver? = null

  /** Nothing happens while it runs. by: who started the recording. */
  @Synchronized
  fun start(context: Context, by: String) {
    if (switched != null) return
    Recorder.log("recording", mapOf("by" to by)) // first, because the website ends older news here
    val app = context.applicationContext
    listOf(internet, location, gps).forEach { it.forget() }
    gps.to(true) // good until it was weak for a while
    battery = LowBattery()
    switched = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) = lookAtLocation(app)
    }.also {
      ContextCompat.registerReceiver(app, it, IntentFilter(LocationManager.PROVIDERS_CHANGED_ACTION), ContextCompat.RECEIVER_NOT_EXPORTED)
    }
    lookAtLocation(app)
    val net = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
    val news = object : ConnectivityManager.NetworkCallback() {
      override fun onLost(network: Network) = connected(null)
      override fun onCapabilitiesChanged(network: Network, can: NetworkCapabilities) = connected(when {
        !can.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) -> null // connected, but nothing gets through
        can.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
        can.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "mobile"
        else -> "other"
      })
    }
    try {
      if (net.activeNetwork == null) connected(null) // Android calls only when there is one
      net.registerDefaultNetworkCallback(news)
      network = news
    } catch (e: RuntimeException) { // such as too many callbacks on some phones
      Recorder.log("fault", mapOf("in" to "internet", "what" to e.javaClass.simpleName))
    }
  }

  @Synchronized
  fun stop(context: Context) {
    val app = context.applicationContext
    switched?.let { app.unregisterReceiver(it) }
    switched = null
    network?.let { (app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager)?.unregisterNetworkCallback(it) }
    network = null
  }

  /** Called often. goodAt: the last good position, by the counter since the phone was switched on. */
  fun look(context: Context, goodAt: Long) {
    lookAtLocation(context)
    val quiet = SystemClock.elapsedRealtime() - goodAt
    val good = !isWeak(goodAt, goodAt + quiet)
    if (gps.to(good)) Recorder.log("gps", if (good) mapOf("good" to true)
      else mapOf("good" to false, "since" to (System.currentTimeMillis() - quiet).toDouble()))
    val power = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager ?: return
    val percent = power.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
    if (battery.step(percent) != null) Recorder.log("battery-low", mapOf("percent" to percent, "charging" to power.isCharging))
  }

  private fun lookAtLocation(context: Context) {
    val places = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return
    val on = LocationManagerCompat.isLocationEnabled(places)
    if (location.to(on)) Recorder.log("location", mapOf("on" to on))
    RideService.located(on)
  }

  private fun connected(by: String?) {
    if (internet.to(by ?: "off")) Recorder.log("internet", mapOf("on" to (by != null), "by" to by))
  }
}

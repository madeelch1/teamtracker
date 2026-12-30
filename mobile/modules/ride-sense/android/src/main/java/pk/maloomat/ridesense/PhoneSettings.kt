package pk.maloomat.ridesense

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat

/** The settings that let the app record, and the pages where the rider changes them. */
internal object PhoneSettings {
  /** Pages of phone makers for apps that may start by themselves. Android has none of its own. */
  private val AUTOSTART = listOf(
    "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity", // Xiaomi, Redmi, Poco
    "com.transsion.phonemaster" to "com.cyin.himgr.autostart.AutoStartActivity", // Tecno, Infinix, itel
    "com.coloros.safecenter" to "com.coloros.safecenter.startupapp.StartupAppListActivity", // Oppo, Realme
    "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
    "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
  )

  fun batteryFree(context: Context) =
    (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isIgnoringBatteryOptimizations(context.packageName) != false

  fun read(context: Context): Map<String, Any?> = mapOf(
    "location" to when {
      Recorder.mayUseLocationAlways(context) -> "always"
      Recorder.has(context, android.Manifest.permission.ACCESS_FINE_LOCATION) -> "using"
      else -> "none"
    },
    "activity" to Recorder.mayFeelActivity(context),
    "battery" to batteryFree(context),
    "notifications" to NotificationManagerCompat.from(context).areNotificationsEnabled(),
    "autostart" to if (autostartPage(context) == null) null else Memory(context).autostartOn,
  )

  /** Android's own question. On phones without it, the page of our app in the settings. */
  @SuppressLint("BatteryLife") // Recording a route all day is what the app is for
  fun askBattery(context: Context): Boolean {
    val app = Uri.fromParts("package", context.packageName, null)
    return open(context, Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, app)) || open(context, Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app))
  }

  fun openAutostart(context: Context): Boolean = autostartPage(context)?.let { open(context, it) } ?: false

  private fun autostartPage(context: Context): Intent? = AUTOSTART.map { (app, page) -> Intent().setComponent(ComponentName(app, page)) }
    .firstOrNull { context.packageManager.resolveActivity(it, 0) != null }

  private fun open(context: Context, page: Intent): Boolean = try {
    context.startActivity(page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (e: Exception) { // some makers lock their pages
    Recorder.log("fault", mapOf("in" to "settings", "what" to e.javaClass.simpleName))
    false
  }
}

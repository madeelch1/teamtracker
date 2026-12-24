package pk.maloomat.ridesense

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import java.net.HttpURLConnection
import java.net.URL

/**
 * Downloads a new version and hands it to Android, which asks the rider.
 * Android itself refuses an app that is not signed with our key, or is older than this one.
 */
internal object Updater {
  /** Returns "asked", or "permission" when the rider must first allow this app to install. */
  fun update(context: Context, from: String): String {
    if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
      val settings = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
      context.startActivity(settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      return "permission"
    }
    require(from.startsWith("https://"))
    val installer = context.packageManager.packageInstaller
    installer.mySessions.forEach { installer.abandonSession(it.sessionId) } // left from a download that was cut off
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(context.packageName) }
    val id = installer.createSession(params)
    try {
      installer.openSession(id).use { session ->
        val web = URL(from).openConnection() as HttpURLConnection
        try {
          web.connectTimeout = 20_000
          web.readTimeout = 30_000
          check(web.responseCode == 200) { "status ${web.responseCode}" }
          val size = web.contentLength.toLong()
          session.openWrite("app", 0, size).use { out ->
            val copied = web.inputStream.use { it.copyTo(out) }
            check(size < 0 || copied == size) { "cut off" }
            session.fsync(out)
          }
        } finally {
          web.disconnect()
        }
        val answer = PendingIntent.getBroadcast(
          context, 3, Intent(context, WakeReceiver::class.java).setAction(WakeReceiver.INSTALL),
          PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0,
        )
        session.commit(answer.intentSender)
      }
    } catch (e: Exception) {
      installer.abandonSession(id)
      throw e
    }
    return "asked"
  }
}

package pk.maloomat.ridesense

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ContentResolver
import android.content.Context
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat

/** What the rider hears and sees besides the notice of the recording. */
internal object Notices {
  private const val LOCATION = 4122
  private const val REMINDER = 4123
  private val PATTERN = longArrayOf(0, 400, 200, 400, 200, 600)

  /** Sounds each time it is called. Then it stays, without a sound, until location is on. */
  fun locationOff(context: Context) = show(context, LOCATION, "location-off", "Location is off", loud = true, sound(context, R.raw.location_off)) {
    setContentTitle("Location is off").setContentText("Your route is not being recorded. Tap to turn on location.").setOngoing(true)
  }

  fun locationBack(context: Context) = show(context, LOCATION, "location-on", "Location is on again", loud = false, sound(context, R.raw.location_on)) {
    setContentTitle("Recording your route").setContentText("Location is on. You don't need to do anything.").setAutoCancel(true).setTimeoutAfter(60_000)
  }

  fun reminder(context: Context) = show(context, REMINDER, "reminder", "When your duty hours begin", loud = false, null) {
    setContentTitle("Your duty hours have begun").setContentText("Tap to start duty.").setAutoCancel(true)
  }

  fun clearLocation(context: Context) = manager(context).cancel(LOCATION)
  fun clearReminder(context: Context) = manager(context).cancel(REMINDER)

  private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

  // By name and not by number, because a channel keeps the address and the numbers change with every version
  private fun sound(context: Context, id: Int) = Uri.Builder().scheme(ContentResolver.SCHEME_ANDROID_RESOURCE)
    .authority(context.packageName).appendPath("raw").appendPath(context.resources.getResourceEntryName(id)).build()

  /** sound: null for the sound the rider chose for all notices. */
  private fun show(context: Context, id: Int, channel: String, name: String, loud: Boolean, sound: Uri?, words: NotificationCompat.Builder.() -> NotificationCompat.Builder) {
    val importance = if (loud) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_DEFAULT
    if (Build.VERSION.SDK_INT >= 26) manager(context).createNotificationChannel(NotificationChannel(channel, name, importance).apply {
      if (sound != null) setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      enableVibration(loud)
      if (loud) vibrationPattern = PATTERN
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
    val notice = RideService.build(context, channel, name, importance).words().setOnlyAlertOnce(false).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setPriority(if (loud) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT) // this and the next two for Android 7
      .setVibrate(if (loud) PATTERN else null).setSound(sound)
    try {
      manager(context).notify(id, notice.build())
    } catch (e: RuntimeException) { // a notice must never stop the recording
      Recorder.log("fault", mapOf("in" to "notice", "what" to e.javaClass.simpleName))
    }
  }
}

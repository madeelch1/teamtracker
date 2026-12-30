package pk.maloomat.ridesense

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import com.google.android.gms.location.ActivityTransitionResult
import com.google.android.gms.location.DetectedActivity

/** Called by Android when the phone restarts, the app is updated, the rider begins to drive, or at a time we asked for. */
class WakeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED -> goOn(context, "restart")
      Intent.ACTION_MY_PACKAGE_REPLACED -> goOn(context, "update")
      ACTIVITY -> ActivityTransitionResult.extractResult(intent)?.transitionEvents?.lastOrNull()?.let { activity(context, it.activityType) }
      INSTALL -> install(context, intent)
      REMIND -> Alarms.remind(context)
      LOOK -> RideService.look()
      Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> Alarms.planReminder(context)
    }
  }

  private fun goOn(context: Context, by: String) {
    Recorder.watchActivity(context) // Android forgets it
    Alarms.planReminder(context)
    val memory = Memory(context)
    if (memory.endAskedAt != null) return Recorder.ring(context) // End duty was tapped just before
    if (!memory.working) return
    if (!Recorder.mayUseLocationAlways(context) || !RideService.begin(context, by)) RideService.askToOpen(context)
  }

  private fun activity(context: Context, type: Int) {
    val memory = Memory(context)
    if (memory.working) {
      Recorder.log("activity", mapOf("type" to type)) // only on duty: 0 vehicle, 1 bicycle, 3 still, 7 walking, 8 running
      return
    }
    val now = System.currentTimeMillis()
    if (memory.endAskedAt != null) return Recorder.ring(context)
    val driving = type == DetectedActivity.IN_VEHICLE
    if (!startsDuty(memory.state(), driving, now, Recorder.zoneMs(now)) || !Recorder.mayUseLocationAlways(context)) return
    memory.selfStart(now)
    if (!RideService.begin(context, RideService.DRIVING)) memory.forgetStart()
  }

  @Suppress("DEPRECATION")
  private fun install(context: Context, intent: Intent) {
    val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
    if (status != PackageInstaller.STATUS_PENDING_USER_ACTION) return Recorder.log("install", mapOf("status" to status))
    val question = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
      else intent.getParcelableExtra(Intent.EXTRA_INTENT)
    question?.let { context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
  }

  internal companion object {
    const val ACTIVITY = "pk.maloomat.ridesense.ACTIVITY"
    const val INSTALL = "pk.maloomat.ridesense.INSTALL"
    const val REMIND = "pk.maloomat.ridesense.REMIND"
    const val LOOK = "pk.maloomat.ridesense.LOOK"
  }
}

package pk.maloomat.ridesense

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.SystemClock

/** Wakes the app at a time, also when the phone sleeps. Android may be some minutes late. */
internal object Alarms {
  /** Plans the reminder for the next beginning of the duty hours. Android forgets it when the phone restarts. */
  fun planReminder(context: Context) {
    val memory = Memory(context)
    val alarm = pending(context, WakeReceiver.REMIND, 3)
    if (!memory.joined) {
      memory.remindAt = null
      return manager(context).cancel(alarm)
    }
    val now = System.currentTimeMillis()
    val at = remindAt(memory.hours, now, Recorder.zoneMs(now), memory.remindAt)
    memory.remindAt = at
    manager(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm)
  }

  fun remind(context: Context) {
    val memory = Memory(context)
    val now = System.currentTimeMillis()
    if (remindsNow(memory.state(), memory.joined, now, Recorder.zoneMs(now))) Notices.reminder(context)
    memory.remindAt = null
    planReminder(context)
  }

  /** With location off no position wakes the phone, so the owner would hear nothing. */
  fun lookLater(context: Context, afterMs: Long) =
    manager(context).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + afterMs, pending(context, WakeReceiver.LOOK, 4))
  fun lookNoMore(context: Context) = manager(context).cancel(pending(context, WakeReceiver.LOOK, 4))

  private fun manager(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  private fun pending(context: Context, action: String, number: Int) = PendingIntent.getBroadcast(
    context, number, Intent(context, WakeReceiver::class.java).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )
}

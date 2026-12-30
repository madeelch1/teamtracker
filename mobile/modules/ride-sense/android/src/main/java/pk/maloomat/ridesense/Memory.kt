package pk.maloomat.ridesense

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

/** What our Android code must remember when the app is closed or the phone restarts. The app itself keeps the duty. */
internal class Memory(context: Context) {
  private val saved: SharedPreferences = context.getSharedPreferences("ride", Context.MODE_PRIVATE)

  /** The rider is on duty and not on a break, so recording must go on. */
  val working: Boolean
    get() = saved.getBoolean("working", false)
  /** On a break. Driving does not end a break. */
  val onBreak: Boolean
    get() = saved.getBoolean("onBreak", false)
  val endedAt: Long?
    get() = time("endedAt")
  /** When duty started by itself. Null when the rider started it. */
  val selfStartedAt: Long?
    get() = time("selfStartedAt")

  /** Duty is over, but the app has not saved that yet. Kept here, so it is not forgotten if Android stops the app. */
  val endAskedAt: Long?
    get() = time("endAskedAt")

  // Each of these changes everything at once, so no half of it is ever seen.
  fun begin() = saved.edit { putBoolean("working", true).putBoolean("onBreak", false) }
  fun selfStart(now: Long) = saved.edit { putBoolean("working", true).putBoolean("onBreak", false).putLong("selfStartedAt", now) }
  fun forgetStart() = saved.edit { putBoolean("working", false).putLong("selfStartedAt", 0) }
  /** Duty that started by itself stays so after a break, so it also ends by itself. */
  fun pause() = saved.edit { putBoolean("working", false).putBoolean("onBreak", true) }
  fun end(now: Long) = saved.edit(commit = true) {
    putBoolean("working", false).putBoolean("onBreak", false).putLong("endedAt", now).putLong("endAskedAt", now)
  }
  /** The app has saved that duty is over. */
  fun ended(at: Long?) = saved.edit {
    putBoolean("working", false).putBoolean("onBreak", false).putLong("selfStartedAt", 0).putLong("endAskedAt", 0)
    if (at != null && at > (endedAt ?: 0)) putLong("endedAt", at)
  }

  /** The owner's choice for the team. */
  var ownerWants: Boolean
    get() = saved.getBoolean("ownerWants", false)
    set(v) = saved.edit { putBoolean("ownerWants", v) }
  /** The rider's answer. Null: not asked yet. */
  var agreed: Boolean?
    get() = if (saved.contains("agreed")) saved.getBoolean("agreed", false) else null
    set(v) = saved.edit { if (v == null) remove("agreed") else putBoolean("agreed", v) }
  var hours: DutyHours
    get() = DutyHours(saved.getInt("from", 7 * 60), saved.getInt("to", 22 * 60))
    set(v) = saved.edit { putInt("from", v.from).putInt("to", v.to) }
  val selfStarts: Boolean
    get() = ownerWants && agreed == true

  /** This phone belongs to a rider of a team, so the reminder makes sense. */
  var joined: Boolean
    get() = saved.getBoolean("joined", false)
    set(v) = saved.edit { putBoolean("joined", v) }
  /** For when the reminder is planned, until it is given. */
  var remindAt: Long?
    get() = time("remindAt")
    set(v) = saved.edit { putLong("remindAt", v ?: 0) }
  /** The rider said that Autostart is on. The phone does not tell us. */
  var autostartOn: Boolean
    get() = saved.getBoolean("autostartOn", false)
    set(v) = saved.edit { putBoolean("autostartOn", v) }

  fun state() = DutyState(working, onBreak, ownerWants, agreed, hours, endedAt, selfStartedAt != null)

  /** Up to when the reasons why Android stopped the app were read. */
  var stopsReadAt: Long
    get() = saved.getLong("stopsReadAt", 0)
    set(v) = saved.edit { putLong("stopsReadAt", v) }

  private fun time(name: String) = saved.getLong(name, 0).takeIf { it > 0 }
}

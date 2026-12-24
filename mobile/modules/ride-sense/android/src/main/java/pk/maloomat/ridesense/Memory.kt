package pk.maloomat.ridesense

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

/** What our Android code must remember when the app is closed or the phone restarts. The app itself keeps the duty. */
internal class Memory(context: Context) {
  private val saved: SharedPreferences = context.getSharedPreferences("ride", Context.MODE_PRIVATE)

  /** The rider is on duty and not on a break, so recording must go on. */
  var working: Boolean
    get() = saved.getBoolean("working", false)
    set(v) = saved.edit { putBoolean("working", v) }
  /** On a break. Driving does not end a break. */
  var onBreak: Boolean
    get() = saved.getBoolean("onBreak", false)
    set(v) = saved.edit { putBoolean("onBreak", v) }
  var endedAt: Long?
    get() = time("endedAt")
    set(v) = keep("endedAt", v)
  /** When duty started by itself. Null when the rider started it. */
  var selfStartedAt: Long?
    get() = time("selfStartedAt")
    set(v) = keep("selfStartedAt", v)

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

  fun state() = DutyState(working, onBreak, ownerWants, agreed, hours, endedAt, selfStartedAt != null)

  /** Up to when the reasons why Android stopped the app were read. */
  var stopsReadAt: Long
    get() = saved.getLong("stopsReadAt", 0)
    set(v) = saved.edit { putLong("stopsReadAt", v) }

  private fun time(name: String) = saved.getLong(name, 0).takeIf { it > 0 }
  private fun keep(name: String, at: Long?) = saved.edit { putLong(name, at ?: 0) }
}

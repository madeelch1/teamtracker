package pk.maloomat.ridesense

import android.content.Context
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.util.zip.GZIPOutputStream

/** The door between JavaScript and our own Android code. */
class RideSenseModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "The app is closing" }

  override fun definition() = ModuleDefinition {
    Name("RideSense")
    Events("ring")

    OnCreate {
      Recorder.bell = { sendEvent("ring", emptyMap<String, Any?>()) }
      appContext.reactContext?.let { Recorder.logStops(it) }
    }
    OnDestroy { Recorder.bell = null }

    Function("clock") { Senses.counter(context) }

    /** Milliseconds since Android started the app. */
    Function("sinceStart") { (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()).toDouble() }

    /** True when Android may stop the app to save battery. */
    Function("isBatteryLimited") {
      (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isIgnoringBatteryOptimizations(context.packageName) == false
    }

    /** Starts recording, or goes on with it. Only while the app is open, or already recording. */
    Function("begin") {
      Memory(context).run {
        working = true
        onBreak = false
      }
      RideService.begin(context, "rider")
    }

    /** Stops recording. onBreak: the duty goes on later. */
    Function("end") { onBreak: Boolean, at: Double? ->
      Memory(context).run {
        working = false
        this.onBreak = onBreak
        selfStartedAt = null
        if (at != null) endedAt = at.toLong()
      }
      Recorder.endAsked = false
      RideService.end(context)
      Recorder.watchActivity(context)
    }

    /** What came after the numbers JavaScript has already saved. */
    Function("take") { fixesDone: Int, logsDone: Int ->
      val memory = Memory(context)
      val (lastFix, fixes) = Recorder.fixes.after(fixesDone)
      val (lastLog, logs) = Recorder.logs.after(logsDone)
      mapOf(
        "fixes" to fixes, "lastFix" to lastFix, "logs" to logs, "lastLog" to lastLog,
        "selfStartedAt" to memory.selfStartedAt?.toDouble(), "endAsked" to Recorder.endAsked,
      )
    }
    Function("rest") { Recorder.rest() }

    Function("settings") {
      val memory = Memory(context)
      mapOf(
        "ownerWants" to memory.ownerWants, "agreed" to memory.agreed, "dutyFrom" to memory.hours.from, "dutyTo" to memory.hours.to,
        "always" to Recorder.mayUseLocationAlways(context), "activity" to Recorder.mayFeelActivity(context),
      )
    }
    Function("setHours") { ownerWants: Boolean, from: Int, to: Int ->
      val memory = Memory(context)
      memory.hours = DutyHours(from, to)
      if (memory.ownerWants != ownerWants) {
        memory.ownerWants = ownerWants
        Recorder.watchActivity(context)
      }
    }
    /** Null: ask again, for a rider who joined anew. */
    Function("agree") { yes: Boolean? ->
      Memory(context).agreed = yes
      Recorder.watchActivity(context)
    }
    Function("watch") { Recorder.watchActivity(context) }

    Function("pack") { text: String ->
      ByteArrayOutputStream().also { out -> GZIPOutputStream(out).use { it.write(text.toByteArray()) } }.toByteArray()
    }

    AsyncFunction("update") { from: String -> Updater.update(context, from) }
  }
}

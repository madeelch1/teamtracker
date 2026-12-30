package pk.maloomat.ridesense

import android.content.Context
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

    OnCreate { appContext.reactContext?.let { Recorder.logStops(it) } }

    Function("clock") { Senses.counter(context) }

    /** Milliseconds since Android started the app. */
    Function("sinceStart") { (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()).toDouble() }

    /** True when Android may stop the app to save battery. */
    Function("isBatteryLimited") { !PhoneSettings.batteryFree(context) }

    /** What the phone allows, and the pages where the rider changes it. */
    Function("phoneSetup") { PhoneSettings.read(context) }
    Function("askBattery") { PhoneSettings.askBattery(context) }
    Function("openAutostart") { PhoneSettings.openAutostart(context) }
    Function("saidAutostart") { on: Boolean -> Memory(context).autostartOn = on }

    /** Whether this phone belongs to a rider, so it reminds them when duty hours begin. */
    Function("joined") { yes: Boolean ->
      Memory(context).joined = yes
      Alarms.planReminder(context)
    }

    /** Starts recording, or goes on with it. Only while the app is open, or already recording. */
    Function("begin") {
      Memory(context).begin()
      RideService.begin(context, "rider")
    }

    /** Stops recording for a break. */
    Function("pause") {
      Memory(context).pause()
      RideService.quiet(context)
      RideService.end()
    }

    /** Stops recording. Remembered until ended() says that the app has saved it. */
    Function("end") { at: Double ->
      Memory(context).end(at.toLong())
      RideService.quiet(context)
    }

    /** Nothing happens when duty has started by itself since JavaScript last looked. */
    Function("ended") { at: Double?, selfStartSeen: Double? ->
      val memory = Memory(context)
      if (memory.working && memory.selfStartedAt != selfStartSeen?.toLong()) {
        Recorder.ring(context)
      } else {
        memory.ended(at?.toLong())
        RideService.end()
        Recorder.watchActivity(context)
      }
    }

    /** Everything waiting. It stays until saved() is called with its numbers. */
    Function("take") {
      val memory = Memory(context)
      val (lastFix, fixes) = Recorder.fixes.all()
      val (lastLog, logs) = Recorder.logs.all()
      mapOf(
        "fixes" to fixes, "lastFix" to lastFix, "logs" to logs, "lastLog" to lastLog,
        "selfStartedAt" to memory.selfStartedAt?.toDouble(), "endAskedAt" to memory.endAskedAt?.toDouble(),
      )
    }
    Function("savedFixes") { last: Int -> Recorder.fixes.saved(last) }
    Function("savedLogs") { last: Int -> Recorder.logs.saved(last) }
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
      Alarms.planReminder(context)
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

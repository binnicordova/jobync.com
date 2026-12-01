package expo.modules.verificationcodes

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class VerificationCodesModule : Module() {
  private val context
    get() = requireNotNull(appContext.reactContext) { "No React context" }

  override fun definition() = ModuleDefinition {
    Name("VerificationCodes")

    /** True once the person turned on notification access for Jobync. */
    Function("hasAccess") {
      NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }

    /** Opens Android's notification-access screen; the person decides there. */
    Function("openAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Employer replies kept on the phone since `sinceMs` (mail apps only). */
    Function("replies") { sinceMs: Double ->
      ReplyStore.since(context, sinceMs.toLong()).map {
        mapOf("app" to it.app, "title" to it.title, "text" to it.text, "postedAt" to it.postedAt.toDouble())
      }
    }

    /** Deletes the replies Aroo has read, up to `untilMs`. */
    Function("forgetReplies") { untilMs: Double ->
      ReplyStore.forget(context, untilMs.toLong())
    }

    /** Notifications that mention a code, posted at or after `sinceMs`. */
    Function("recent") { sinceMs: Double ->
      CodeListenerService.since(sinceMs.toLong()).map {
        mapOf("app" to it.app, "title" to it.title, "text" to it.text, "postedAt" to it.postedAt.toDouble())
      }
    }
  }
}

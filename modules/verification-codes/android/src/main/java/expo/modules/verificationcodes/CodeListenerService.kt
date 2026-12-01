package expo.modules.verificationcodes

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Keeps, in memory only, the last few notifications that mention a code
 * (an email preview, an SMS, a WhatsApp message), for 20 minutes; Aroo's form
 * step reads the code it is waiting for and ignores the rest.
 *
 * It also hands mail about a job application to ReplyStore, so Aroo can
 * learn what employers answered even when the reply arrives while the app is
 * closed. Nothing leaves the phone.
 */
class CodeListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val extras = sbn.notification?.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
    val text = listOfNotNull(
      extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString(),
      extras.getCharSequence(Notification.EXTRA_TEXT)?.toString(),
      extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)?.joinToString("\n")
    ).joinToString("\n")
    val all = "$title\n$text"
    if (sbn.packageName in ReplyStore.MAIL_APPS && ReplyStore.REPLY_HINT.containsMatchIn(all)) {
      ReplyStore.add(applicationContext, ReplyStore.Reply(sbn.packageName, title, text, System.currentTimeMillis()))
    }
    if (!CODE_HINT.containsMatchIn(all)) return
    synchronized(recent) {
      recent.add(Entry(sbn.packageName, title, text, System.currentTimeMillis()))
      val cutoff = System.currentTimeMillis() - KEEP_MS
      recent.removeAll { it.postedAt < cutoff }
      while (recent.size > MAX) recent.removeAt(0)
    }
  }

  data class Entry(val app: String, val title: String, val text: String, val postedAt: Long)

  companion object {
    private const val KEEP_MS = 20 * 60 * 1000L
    private const val MAX = 30
    private val CODE_HINT = Regex("(?i)(code|c[oó]digo|pin|otp|verif)")
    val recent = mutableListOf<Entry>()

    fun since(sinceMs: Long): List<Entry> = synchronized(recent) {
      recent.filter { it.postedAt >= sinceMs }.toList()
    }
  }
}

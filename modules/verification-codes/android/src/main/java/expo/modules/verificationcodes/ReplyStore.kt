package expo.modules.verificationcodes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Employer replies waiting for Aroo to read them, in the app's private
 * storage on the phone. Only mail apps, only messages about an application,
 * at most 60 of them for at most 30 days; once Aroo has read a batch he
 * keeps only the verdict and deletes the text here (see forget).
 */
object ReplyStore {
  private const val PREFS = "aroo_replies"
  private const val KEY = "items"
  private const val KEEP_MS = 30L * 24 * 60 * 60 * 1000
  private const val MAX = 60
  private const val MAX_TEXT = 600

  val MAIL_APPS = setOf(
    "com.google.android.gm",
    "com.microsoft.office.outlook",
    "com.samsung.android.email.provider",
    "com.yahoo.mobile.client.android.mail",
    "ch.protonmail.android",
    "me.proton.android.mail",
    "com.readdle.spark",
    "com.fsck.k9",
    "com.android.email"
  )

  val REPLY_HINT = Regex(
    "(?i)(applica|interview|candida|position|offer|opportunit|recruit|hiring|unfortunately|next step|entrevista|postulaci|entrevue)"
  )

  data class Reply(val app: String, val title: String, val text: String, val postedAt: Long)

  private fun read(context: Context): MutableList<Reply> {
    val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]") ?: "[]"
    val array = try { JSONArray(raw) } catch (e: Exception) { JSONArray() }
    return (0 until array.length()).mapNotNull { i ->
      val item = array.optJSONObject(i) ?: return@mapNotNull null
      Reply(item.optString("app"), item.optString("title"), item.optString("text"), item.optLong("postedAt"))
    }.toMutableList()
  }

  private fun write(context: Context, items: List<Reply>) {
    val array = JSONArray()
    items.forEach {
      array.put(JSONObject().put("app", it.app).put("title", it.title).put("text", it.text).put("postedAt", it.postedAt))
    }
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, array.toString()).apply()
  }

  @Synchronized
  fun add(context: Context, reply: Reply) {
    val cutoff = System.currentTimeMillis() - KEEP_MS
    val items = read(context).filter { it.postedAt >= cutoff }.toMutableList()
    items.add(reply.copy(text = reply.text.take(MAX_TEXT)))
    write(context, items.takeLast(MAX))
  }

  @Synchronized
  fun since(context: Context, sinceMs: Long): List<Reply> =
    read(context).filter { it.postedAt >= sinceMs }

  /** Deletes every reply posted up to `untilMs`: Aroo has kept what he needed. */
  @Synchronized
  fun forget(context: Context, untilMs: Long) {
    write(context, read(context).filter { it.postedAt > untilMs })
  }
}

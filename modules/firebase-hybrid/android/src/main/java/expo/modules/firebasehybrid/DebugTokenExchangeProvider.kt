package expo.modules.firebasehybrid

import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.AppCheckProvider
import com.google.firebase.appcheck.AppCheckProviderFactory
import com.google.firebase.appcheck.AppCheckToken
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * App Check provider that exchanges a console-registered debug token through
 * the App Check REST API, the same path the JavaScript layer uses. One token
 * then covers web and Android. Debug tokens are accepted for hackathon builds;
 * production should switch to Play Integrity.
 */
internal class DebugTokenExchangeProvider(
  private val apiKey: String,
  private val projectId: String,
  private val appId: String,
  private val debugToken: String,
) : AppCheckProvider {
  private val executor = Executors.newSingleThreadExecutor()

  override fun getToken(): Task<AppCheckToken> = Tasks.call(executor) {
    val url = URL(
      "https://firebaseappcheck.googleapis.com/v1/projects/$projectId/apps/$appId:exchangeDebugToken?key=$apiKey"
    )
    val connection = url.openConnection() as HttpURLConnection
    try {
      connection.requestMethod = "POST"
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "application/json")
      connection.outputStream.use {
        it.write(JSONObject().put("debugToken", debugToken).toString().toByteArray())
      }
      if (connection.responseCode !in 200..299) {
        throw IllegalStateException("App Check debug token exchange failed (${connection.responseCode})")
      }
      val body = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
      val ttlSeconds = body.optString("ttl", "3600s").removeSuffix("s").toDoubleOrNull() ?: 3600.0
      ExchangedToken(body.getString("token"), System.currentTimeMillis() + (ttlSeconds * 1000).toLong())
    } finally {
      connection.disconnect()
    }
  }

  private class ExchangedToken(
    private val token: String,
    private val expireTimeMillis: Long,
  ) : AppCheckToken() {
    override fun getToken(): String = token
    override fun getExpireTimeMillis(): Long = expireTimeMillis
  }

  class Factory(
    private val apiKey: String,
    private val projectId: String,
    private val appId: String,
    private val debugToken: String,
  ) : AppCheckProviderFactory {
    override fun create(firebaseApp: FirebaseApp): AppCheckProvider =
      DebugTokenExchangeProvider(apiKey, projectId, appId, debugToken)
  }
}

package expo.modules.firebasehybrid

import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.ai.FirebaseAI
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.ai
import com.google.firebase.ai.ondevice.FirebaseAIOnDevice
import com.google.firebase.ai.ondevice.OnDeviceModelStatus
import com.google.firebase.ai.type.FirebaseAIOnDeviceNotAvailableException
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val APP_NAME = "jobync-hybrid"

class ConfigureOptions : Record {
  @Field val apiKey: String = ""
  @Field val projectId: String = ""
  @Field val appId: String = ""
  @Field val androidAppId: String = ""
  @Field val appCheckDebugToken: String = ""
}

class GenerateOptions : Record {
  @Field val prompt: String = ""
  @Field val cloudModel: String = ""
  @Field val onDeviceOnly: Boolean = false
  // Cloud calls on the phone come through here too, so they carry this
  // module's App Check token (Play Integrity in store builds).
  @Field val cloudOnly: Boolean = false
  @Field val maxOutputTokens: Int? = null
  @Field val temperature: Double? = null
  @Field val jsonOutput: Boolean = true
}

private class AiCodedException(code: String, message: String, cause: Throwable? = null) :
  CodedException(code, message, cause)

/**
 * Firebase AI Logic hybrid inference on Android: Gemini Nano through ML Kit /
 * AICore when the phone has it, Gemini in the cloud otherwise. Firebase makes
 * the device/cloud decision; the reply says which side answered.
 */
@OptIn(PublicPreviewAPI::class)
class FirebaseHybridModule : Module() {
  private var ai: FirebaseAI? = null

  override fun definition() = ModuleDefinition {
    Name("FirebaseHybrid")

    AsyncFunction("configure") { options: ConfigureOptions ->
      configure(options)
    }

    AsyncFunction("status") Coroutine { ->
      when (FirebaseAIOnDevice.checkStatus()) {
        OnDeviceModelStatus.AVAILABLE -> "available"
        OnDeviceModelStatus.DOWNLOADING -> "downloading"
        OnDeviceModelStatus.DOWNLOADABLE -> "downloadable"
        else -> "unavailable"
      }
    }

    AsyncFunction("generate") Coroutine { options: GenerateOptions ->
      generate(options)
    }
  }

  private fun configure(options: ConfigureOptions) {
    if (ai != null) return
    val context = requireNotNull(appContext.reactContext) { "React context is not ready" }
    // A debug token is registered on the web app, so development builds keep
    // that app's ID. Store builds carry no token: they run as the Android app,
    // whose Play signing key Firebase trusts through Play Integrity.
    val useDebugToken = options.appCheckDebugToken.isNotBlank()
    val usePlayIntegrity = !useDebugToken && options.androidAppId.isNotBlank()
    val appId = if (usePlayIntegrity) options.androidAppId else options.appId
    val app = FirebaseApp.getApps(context).firstOrNull { it.name == APP_NAME }
      ?: FirebaseApp.initializeApp(
        context,
        FirebaseOptions.Builder()
          .setApiKey(options.apiKey)
          .setProjectId(options.projectId)
          .setApplicationId(appId)
          // Play Integrity reads the Cloud project number from here and fails
          // on a null; app IDs carry it ("1:<number>:android:<hash>").
          .setGcmSenderId(appId.split(":").getOrNull(1).orEmpty())
          .build(),
        APP_NAME
      )
    val appCheck = FirebaseAppCheck.getInstance(app)
    if (useDebugToken) {
      appCheck.installAppCheckProviderFactory(
        DebugTokenExchangeProvider.Factory(
          options.apiKey,
          options.projectId,
          appId,
          options.appCheckDebugToken
        )
      )
    } else if (usePlayIntegrity) {
      appCheck.installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance())
    }
    ai = Firebase.ai(app, GenerativeBackend.googleAI())
  }

  private suspend fun generate(options: GenerateOptions): Map<String, Any?> {
    val firebaseAi = ai ?: throw AiCodedException("ERR_NOT_CONFIGURED", "Call configure() first")
    val mode = when {
      options.onDeviceOnly -> InferenceMode.ONLY_ON_DEVICE
      options.cloudOnly -> InferenceMode.ONLY_IN_CLOUD
      else -> InferenceMode.PREFER_ON_DEVICE
    }
    val model = firebaseAi.generativeModel(
      modelName = options.cloudModel,
      generationConfig = generationConfig {
        if (options.jsonOutput) responseMimeType = "application/json"
        options.maxOutputTokens?.let { maxOutputTokens = it }
        options.temperature?.let { temperature = it.toFloat() }
      },
      onDeviceConfig = OnDeviceConfig(
        mode = mode,
        maxOutputTokens = options.maxOutputTokens,
        temperature = options.temperature?.toFloat()
      )
    )
    return try {
      val response = model.generateContent(options.prompt)
      mapOf(
        "text" to (response.text ?: ""),
        "source" to if (response.inferenceSource == InferenceSource.ON_DEVICE) "on-device" else "cloud"
      )
    } catch (error: FirebaseAIOnDeviceNotAvailableException) {
      throw AiCodedException("ERR_ON_DEVICE_UNAVAILABLE", error.message ?: "On-device model unavailable", error)
    } catch (error: QuotaExceededException) {
      throw AiCodedException("ERR_RATE_LIMITED", error.message ?: "Quota exceeded", error)
    } catch (error: Exception) {
      throw AiCodedException("ERR_GENERATION_FAILED", error.message ?: error.toString(), error)
    }
  }
}

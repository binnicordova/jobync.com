import ExpoModulesCore
import FirebaseAILogic
import FirebaseAppCheck
import FirebaseCore

private let appName = "jobync-hybrid"
/// `rawResponse.modelVersion` reported by Firebase when Apple's model answered.
private let onDeviceModelVersion = "apple-foundation-models"

struct ConfigureOptions: Record {
  @Field var apiKey: String = ""
  @Field var projectId: String = ""
  @Field var appId: String = ""
  @Field var appCheckDebugToken: String = ""
}

struct GenerateOptions: Record {
  @Field var prompt: String = ""
  @Field var cloudModel: String = ""
  @Field var onDeviceOnly: Bool = false
  @Field var maxOutputTokens: Int?
  @Field var temperature: Double?
  @Field var jsonOutput: Bool = true
}

final class HybridException: GenericException<(code: String, message: String)> {
  override var code: String { param.code }
  override var reason: String { param.message }
}

/// Firebase AI Logic hybrid inference on iOS: Apple Foundation Models on the
/// device when Apple Intelligence is on, Gemini in the cloud otherwise.
/// Firebase decides; the reply says which side answered.
public final class FirebaseHybridModule: Module {
  private var ai: FirebaseAI?

  public func definition() -> ModuleDefinition {
    Name("FirebaseHybrid")

    AsyncFunction("configure") { (options: ConfigureOptions) in
      try self.configure(options)
    }

    AsyncFunction("status") { () -> String in
      Self.status()
    }

    AsyncFunction("generate") { (options: GenerateOptions) async throws -> [String: Any] in
      try await self.generate(options)
    }
  }

  private func configure(_ options: ConfigureOptions) throws {
    if ai != nil { return }
    if FirebaseApp.app(name: appName) == nil {
      // The sender ID is the second segment of a Firebase app ID: 1:<sender>:<platform>:<hash>.
      let senderId = options.appId.split(separator: ":").dropFirst().first.map(String.init) ?? ""
      let firebaseOptions = FirebaseOptions(googleAppID: options.appId, gcmSenderID: senderId)
      firebaseOptions.apiKey = options.apiKey
      firebaseOptions.projectID = options.projectId
      if !options.appCheckDebugToken.isEmpty {
        // Must be set before the app is configured.
        AppCheck.setAppCheckProviderFactory(
          DebugTokenExchangeProvider.Factory(
            apiKey: options.apiKey,
            projectId: options.projectId,
            appId: options.appId,
            debugToken: options.appCheckDebugToken
          )
        )
      }
      FirebaseApp.configure(name: appName, options: firebaseOptions)
    }
    guard let app = FirebaseApp.app(name: appName) else {
      throw HybridException((code: "ERR_NOT_CONFIGURED", message: "Firebase app could not be created"))
    }
    ai = FirebaseAI.firebaseAI(app: app, backend: .googleAI())
  }

  private static func status() -> String {
    switch FirebaseAI.SystemLanguageModel.default.availability {
    case .available:
      return "available"
    case let .unavailable(reason):
      // The model downloads in the background once Apple Intelligence is on.
      return reason == .modelNotReady ? "downloading" : "unavailable"
    }
  }

  private func generate(_ options: GenerateOptions) async throws -> [String: Any] {
    guard let ai else {
      throw HybridException((code: "ERR_NOT_CONFIGURED", message: "Call configure() first"))
    }
    let model: any LanguageModelProvider = options.onDeviceOnly
      ? .systemModel()
      : .hybridModel(primary: .systemModel(), secondary: .geminiModel(name: options.cloudModel))
    // A new session per request: sessions keep history, and each triage is single-turn.
    let session = ai.generativeModelSession(model: model)
    do {
      let response = try await session.respond(to: options.prompt)
      let version = response.rawResponse.modelVersion
      return [
        "text": response.content,
        "source": version.hasPrefix(onDeviceModelVersion) ? "on-device" : "cloud",
      ]
    } catch {
      if options.onDeviceOnly, Self.status() != "available" {
        throw HybridException((code: "ERR_ON_DEVICE_UNAVAILABLE", message: error.localizedDescription))
      }
      throw HybridException((code: "ERR_GENERATION_FAILED", message: error.localizedDescription))
    }
  }
}

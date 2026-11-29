import FirebaseAppCheck
import FirebaseCore
import Foundation

/// App Check provider that exchanges a console-registered debug token through
/// the App Check REST API, the same path the JavaScript layer and Android use,
/// so one token covers every platform. Production should use App Attest.
final class DebugTokenExchangeProvider: NSObject, AppCheckProvider {
  private let apiKey: String
  private let projectId: String
  private let appId: String
  private let debugToken: String

  init(apiKey: String, projectId: String, appId: String, debugToken: String) {
    self.apiKey = apiKey
    self.projectId = projectId
    self.appId = appId
    self.debugToken = debugToken
  }

  func getToken(completion handler: @escaping (AppCheckToken?, Error?) -> Void) {
    let address = "https://firebaseappcheck.googleapis.com/v1/projects/\(projectId)/apps/\(appId):exchangeDebugToken?key=\(apiKey)"
    guard let url = URL(string: address) else {
      handler(nil, URLError(.badURL))
      return
    }
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try? JSONSerialization.data(withJSONObject: ["debugToken": debugToken])

    URLSession.shared.dataTask(with: request) { data, response, error in
      if let error {
        handler(nil, error)
        return
      }
      guard
        let status = (response as? HTTPURLResponse)?.statusCode, (200..<300).contains(status),
        let data,
        let body = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
        let token = body["token"] as? String
      else {
        handler(nil, URLError(.badServerResponse))
        return
      }
      let ttl = Double((body["ttl"] as? String ?? "3600s").replacingOccurrences(of: "s", with: "")) ?? 3600
      handler(AppCheckToken(token: token, expirationDate: Date().addingTimeInterval(ttl)), nil)
    }.resume()
  }

  final class Factory: NSObject, AppCheckProviderFactory {
    private let make: () -> DebugTokenExchangeProvider

    init(apiKey: String, projectId: String, appId: String, debugToken: String) {
      make = {
        DebugTokenExchangeProvider(
          apiKey: apiKey, projectId: projectId, appId: appId, debugToken: debugToken
        )
      }
    }

    func createProvider(with app: FirebaseApp) -> AppCheckProvider? {
      make()
    }
  }
}

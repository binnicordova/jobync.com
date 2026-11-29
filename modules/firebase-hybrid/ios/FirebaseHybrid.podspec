Pod::Spec.new do |s|
  s.name           = 'FirebaseHybrid'
  s.version        = '0.1.0'
  s.summary        = 'Firebase AI Logic hybrid inference (Apple Foundation Models + Gemini) for Jobync.'
  s.description    = 'Local Expo module: on-device Apple Foundation Models with Gemini cloud fallback through Firebase AI Logic.'
  s.author         = 'Binni Cordova'
  s.homepage       = 'https://github.com/binnicordova/jobync.com'
  s.license        = 'MIT'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  # Firebase ships hybrid inference (HybridModel + SystemLanguageModel) only as
  # a Swift package. 12.18.0 is the last release with that API that builds with
  # Xcode 26; 13.x replaced it with GeminiLanguageModel, which needs Xcode 27.
  spm_dependency(s,
    url: 'https://github.com/firebase/firebase-ios-sdk.git',
    requirement: { kind: 'exactVersion', version: '12.18.0' },
    products: ['FirebaseAILogic', 'FirebaseAppCheck']
  )

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end

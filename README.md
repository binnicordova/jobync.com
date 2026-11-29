![JobYnc — AI Career Copilot](./resources/jobync-thumb.png)

# Jobync

Jobync reads the job posting you're looking at, compares it with your resume, and tells you whether it's worth your application: **worth applying**, **a stretch**, or **skip this one**, with the one thing to do next. Every gap it names comes with the posting's own words, so you can check it against the page instead of trusting the AI.

It runs on Android, iOS and the web from one Expo codebase, and it uses [Firebase AI Logic](https://firebase.google.com/docs/ai-logic) hybrid inference: the phone's or the browser's own model when there is one, Gemini in the cloud when there isn't.

<p align="center">
  <img src="./resources/store_0.png" width="32%" />
  <img src="./resources/store_1.png" width="32%" />
  <img src="./resources/store_2.png" width="32%" />
</p>

## Jobync on a real phone and in Chrome

<p align="center">
  <img src="./docs/images/android-resume-picker.png" width="24%" alt="Choosing the resume PDF with the system picker" />
  <img src="./docs/images/android-verdict-from-pdf.png" width="24%" alt="Verdict for a Groww posting, built from the resume PDF" />
  <img src="./docs/images/android-verdict-evidence.png" width="24%" alt="A missing skill shown with the posting's own sentence" />
</p>
<p align="center">
  <img src="./docs/images/web-job-posting.jpg" width="40%" alt="The same in-app browser and Analyze button on the web" />
  <img src="./docs/images/web-verdict.jpg" width="56%" alt="The web verdict with the verified quote" />
</p>

## Why hybrid matters here

A job search means opening dozens of postings a day. Sending each one to a cloud model costs money and sends your resume out every time, so most tools make you press a button per job.

On-device inference is free and private, so Jobync can afford to check **every posting you open**. When Gemini Nano (Android, Chrome) or Apple Foundation Models (iOS) is available, the verdict appears on the Analyze button before you tap anything. The cloud is used only when you ask: for a posting too long for the local model, on a device without one, or to tailor your resume and cover letter.

| Task | Where it runs | Why |
|---|---|---|
| Triage a posting while you browse | Device only, never the cloud | Free and private, so it can run on every page |
| Triage on tap | Device first, then Gemini in the cloud | You asked, so a cloud call is fine |
| Read your resume PDF | Device (PDFKit, PDFBox, PDF.js) | The file never leaves the device |
| Build your profile from the resume | Device when it fits, else cloud | Personal data stays local when possible |
| Tailor resume and cover letter | Cloud | Long context and careful writing |

Every result is labelled **analyzed on this device** or **analyzed in the cloud**.

## How each platform runs on-device inference

| Platform | On device | Cloud | Through Firebase AI Logic |
|---|---|---|---|
| Web (Chrome desktop) | Gemini Nano via Chrome's Prompt API | Gemini | Yes: `firebase/ai` with `InferenceMode.PREFER_ON_DEVICE` (`ONLY_ON_DEVICE` for automatic triage) |
| Android | Gemini Nano via ML Kit / AICore | Gemini | Yes: `firebase-ai` + `firebase-ai-ondevice` in a local Expo module ([modules/firebase-hybrid](modules/firebase-hybrid)) |
| iOS | Apple Foundation Models (iOS 26+, Apple Intelligence) | Gemini | Yes: Firebase AI Logic 12.18 `hybridModel(primary: .systemModel(), secondary: .geminiModel(...))` in the same local module, linked as a Swift package through React Native's `spm_dependency` |

App Check protects every Firebase AI Logic call (reCAPTCHA Enterprise or a registered debug token on web, a debug-token exchange on native).

## What makes the answers trustworthy

- **Evidence, checked by code.** Each missing skill and dealbreaker carries a quote from the posting. A quote is kept only if those words really appear in the posting text ([`evidence.ts`](src/career/domain/evidence.ts)).
- **No unbacked "skip".** A dealbreaker without a verified quote is dropped, and a "skip" verdict needs at least one verified dealbreaker ([`jobFit.ts`](src/career/domain/jobFit.ts)). Small on-device models sometimes contradict themselves; a wrong "skip" costs the user a job.
- **No invented experience.** Tailored resumes only feature skills your resume shows. Gaps stay visible as gaps; they're never written into your resume.

## Architecture

The code is organised by domain, with ports and adapters around the AI and the file system:

```
src/ai/                     Hybrid inference, independent of the job domain
  domain/                   Routing policy, ports, schema validation, errors (pure)
  application/              HybridInferenceService: route, try, validate, fall back
  infrastructure/           Firebase web hybrid, Firebase cloud, native hybrid module
src/career/                 The job-search domain
  domain/                   Job fit, evidence, auto-triage rules, resume import rules
  application/              Use cases: triageJobPosting, importResumeFromPdf,
                            extractCandidateProfile, generateApplicationDocuments
  infrastructure/           PDF picker and readers (native and web)
  prompts/                  Cloud and compact on-device prompts
src/browser/                In-app browser rules and the page-reading script
modules/firebase-hybrid/    Local Expo module: Firebase AI Logic hybrid on Android
```

Metro picks the platform adapter (`*.web.ts(x)`), so screens never branch on the platform. The routing policy is a pure function with unit tests for every route.

### One screen on every platform

The app is the same on Android, iOS and the web: an in-app browser with an address bar, and an **Analyze Job** button when the page is a posting. [`BrowserView`](src/browser/BrowserView/types.ts) has two adapters:

- **iOS and Android:** the platform WebView.
- **Web:** a browser page can't show or read another site from inside itself, so the server route [`/api/page`](src/app/api/page+api.ts) fetches the page, strips its scripts, and the app shows it in a sandboxed frame where the page's own code can't run. Links, in-page search forms and back/forward stay inside the app. The route only fetches public http(s) pages: local and private addresses are refused (SSRF protection), with a 12 s timeout and a 3 MB cap.

The same page-reading script runs on every platform.

## Run it

Requirements: Bun or Node 20+, a Firebase project with **Firebase AI Logic** enabled (Gemini Developer API) and **App Check**.

```sh
bun install
cp .env.example .env   # fill in the Firebase web app config and an App Check debug token
```

Web (Chrome). The web build uses server output, because `/api/page` runs on the server:

```sh
bun run web
```

Android and iOS need a development build, because on-device AI and PDF reading are native modules that Expo Go doesn't include:

```sh
APP_VARIANT=development npx expo run:android
APP_VARIANT=development npx expo run:ios
```

Tests and checks:

```sh
bun run testFinal
bun run types
bun run format:check
```

## Limits

- On-device models are small: about 4,000 tokens on Android and iOS, 6,000 in Chrome. Long postings go to the cloud when you tap Analyze; automatic triage skips them.
- Gemini Nano needs a supported Android phone (see [ML Kit device support](https://developers.google.com/ml-kit/genai#prompt-device)) or Chrome 139+ on desktop. Apple Foundation Models needs an Apple Intelligence device.
- Scanned resumes (images with no text layer) can't be read; export a text PDF.
- On the web, pages are fetched by the server, so sites that need a login or render only with JavaScript show less. Web search goes through DuckDuckGo, which can ask the server to prove it isn't a bot after many searches; job links always open directly.
- The iOS hybrid module targets Firebase 12.18, the last release with `HybridModel` that builds with Xcode 26. Firebase 13 replaced it with `GeminiLanguageModel`, which needs Xcode 27 and iOS 27.

## License

[MIT](LICENSE)

## Contact

- [![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-%230072b1?logo=linkedin)](https://www.linkedin.com/in/binnicordova)
- [![Calendar](https://img.shields.io/badge/Calendar-Book%20a%20Meeting-%23FF7F50?logo=google-calendar)](https://calendly.com/binnizenobiocordovaleandro/meet)
- [![GitHub](https://img.shields.io/badge/GitHub-Profile-%23808080?logo=github)](https://github.com/binnizenobiocordovaleandro)
- [![Email](https://img.shields.io/badge/Email-Send%20Mail-%23FF5722?logo=gmail)](mailto:binnizenobiocordovaleandro@gmail.com)
- [![Phone](https://img.shields.io/badge/Phone-Call-%234CAF50?logo=phone)](tel:+1-650-374-4225)

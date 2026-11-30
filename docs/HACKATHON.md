# #BuildHybridAI submission notes

Drafts for the Devpost form. Everything here describes what the code does today; edit freely before submitting.

## Platform category

**Web (Chrome)** is the primary category: it uses Firebase AI Logic's own hybrid mode end to end. Android and iOS also run Firebase AI Logic hybrid through one local Expo module: `firebase-ai-ondevice` (Gemini Nano) on Android, and Firebase 12.18's `HybridModel` with Apple Foundation Models on iOS.

## Tagline

Pick your resume once. Jobync finds the jobs that fit, writes each letter on your device, fills the form and sends it.

## What it does

Jobync is a job-search copilot for Android, iOS and the web. You browse job boards inside the app, the same way on all three platforms, and Jobync compares the posting with your resume: worth applying, a stretch, or skip this one, with a match score, the skills you're missing and the one thing to do next.

Each missing skill and each dealbreaker shows the sentence from the posting that states it. Those quotes are checked against the posting text in code; a quote the model invented is dropped, and a "skip" verdict needs at least one verified dealbreaker.

Your resume is a PDF you choose once. It's read on the device (PDFKit on iOS, PDFBox on Android, PDF.js on the web), turned into a profile, and used for every posting after that. When you decide to apply, Jobync tailors your resume and cover letter to the role, featuring only skills your resume actually shows.

### Autopilot

After the resume, Jobync needs no more taps. It builds a search plan from the resume on the device, finds hiring companies with Gemini and Google Search grounding, reads their open roles from Greenhouse, Lever and Ashby's public APIs, and works through them in the in-app browser where you can watch: each posting is checked against the resume (with verified quotes), a good fit gets a cover letter written on the device and a tailored resume, and the form is filled and submitted. Postings it can't apply to truthfully (a citizenship rule, a language, a country you can't work in) are marked "Not sent" with the posting's own words.

- **Answers from the resume, asked at most once.** Work rights, start date, age, clearance and salary come from the resume and the posting; everything else a form asks is answered from resume facts or from earlier answers, matched on the device. A question only the person can answer is asked once and remembered for every later form, on the phone.
- **Security codes.** When a form emails a code after Submit, an Android notification listener (local Expo module [modules/verification-codes](../modules/verification-codes)) reads it from Gmail, SMS or WhatsApp, but only from a message that names the employer or the application.
- **Honest limits.** Jobync never bypasses a CAPTCHA or an anti-bot check: such a form becomes "Tap to finish", already filled. A send that the site doesn't confirm is never resent.
- **Tested live** on a Samsung Galaxy A26 from a fresh install: confirmed applications sent to Block and Databricks with no taps after the resume.

## How we used Firebase AI Logic

- **Web:** `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, ... })` runs Gemini Nano in Chrome and falls back to Gemini in the cloud. `response.inferenceSource` drives the "analyzed on this device / in the cloud" label. Automatic triage uses `ONLY_ON_DEVICE`, so it can never create a cloud cost.
- **Android:** a local Expo module ([modules/firebase-hybrid](../modules/firebase-hybrid)) wraps `firebase-ai` 18.2.0 and `firebase-ai-ondevice` with `OnDeviceConfig(mode = PREFER_ON_DEVICE)`, checks `FirebaseAIOnDevice.checkStatus()` for readiness, and reports `response.inferenceSource` back to JavaScript.
- **iOS:** the same module wraps Firebase AI Logic 12.18 (`hybridModel(primary: .systemModel(), secondary: .geminiModel(name:))`), linked as a Swift package through React Native's `spm_dependency`. `rawResponse.modelVersion` says whether Apple's model answered.
- **Cloud on every platform:** Gemini (`gemini-3.5-flash-lite`) through `firebase/ai` with JSON Schema structured output, for long postings, profile building and resume tailoring.
- **App Check** protects every call: reCAPTCHA Enterprise or a registered debug token on web, and the same debug token exchanged through the App Check API on native.

One routing policy decides where each task runs: device first when the model is ready and the prompt fits its context window (about 4k tokens), the cloud when the user asked and the device can't serve it, and never the cloud for work the user didn't ask for.

## Why hybrid, specifically

Checking a posting costs a cloud call, so job tools usually make you press a button per job. On-device inference is free and private, which changes what's affordable: Jobync can triage every posting you open and show the verdict on the Analyze button before you tap. The cloud stays for the moments that need it, when you commit to applying.

## Built during the submission period (Nov 11 – Nov 30, 2026)

Jobync existed before the hackathon as an Expo app that called DeepSeek from the client to score a job against a pasted resume. During the period it was rebuilt around hybrid inference:

- Replaced DeepSeek (an API key shipped inside the app) with Firebase AI Logic plus App Check.
- Upgraded from Expo SDK 54 to SDK 58 and made the app run on the web as well as Android and iOS, with the same in-app browser everywhere: on the web, an Expo Router API route fetches job pages and the app shows them in a sandboxed frame.
- Built the hybrid AI layer: a pure routing policy, ports for on-device and cloud models, schema validation, fallback, and adapters for Firebase web hybrid, Firebase native hybrid on Android and iOS (new local Expo module), and Firebase cloud.
- Added automatic on-device triage while browsing, evidence quotes verified against the posting, and verdict rules that forbid unbacked "skip" answers.
- Replaced resume pasting with on-device PDF import.
- Removed the old resume patching that inserted skills the user didn't have into "tailored" resumes.
- Fixed the page reader, which never ran on any page because of an escaping bug, so earlier analyses ignored the posting text.
- Removed an unrelated background task that fetched news articles every 15 minutes.
- Added unit tests for the routing policy, the inference service, the domain rules, the PDF import and the page script.
- Built the autopilot: search plan, company discovery with Google Search grounding, public ATS APIs, ranking by fit and work rights, on-device cover letters, form filling (including React-select dropdowns and file uploads), automatic submit, answer memory and the verification-code module. 220 unit tests in total.

## Challenges

- Expo can't reach Firebase's native hybrid SDKs from JavaScript, so Android and iOS needed a local native module, with its own App Check provider that reuses the web debug token. On iOS, Firebase ships hybrid inference only as a Swift package, so the pod links it with React Native's `spm_dependency`, and it pins 12.18 because Firebase 13 moved to an API that needs Xcode 27.
- A web page can't show or read another site's job posting, so the web build gained a server route that fetches public pages (with SSRF protection) for a script-free sandboxed frame.
- On-device structured output on Android needs compile-time `@Generable` classes; Jobync sends the JSON Schema in the prompt instead and validates the answer in the domain layer, falling back to the cloud when a small model's JSON doesn't hold up.
- Small models invent requirements. Verifying quotes against the posting text turned that from a prompt-engineering problem into a deterministic check.

## What's next

- Move iOS to Firebase 13's `GeminiLanguageModel` once Xcode 27 is available.
- Verification codes on iOS (no notification access there; a share extension for the code email instead).
- A saved list of triaged postings in Firestore.

## Demo video script (under 3 minutes)

1. **0:00–0:20** — The problem, on screen: a job board with 40 postings. "Which of these is worth an application?"
2. **0:20–0:50** — Android: open Jobync, choose the resume PDF ("Reading your resume… Building your profile…").
3. **0:50–1:30** — Open a Greenhouse posting. Tap Analyze. Show the verdict, match score, missing skills with the posting's quotes, and the next step. Point at "Analyzed in the cloud" (this phone has no Gemini Nano).
4. **1:30–2:15** — Chrome desktop with Gemini Nano ready: open the same posting in Jobync's web browser. Without tapping, the Analyze button turns into "Worth applying · 88%". Open it: "Analyzed on this device · private · free".
5. **2:15–2:45** — Show a dealbreaker with its quote, then the routing table in the README: device for automatic work, cloud only on request.
6. **2:45–3:00** — Generate the tailored resume; the card says how many of the job's skills it features from your own resume.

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

## Autopilot: from one resume to sent applications

<p align="center">
  <img src="./docs/images/android-autopilot-1-resume.png" width="24%" alt="First launch: the resume is the only thing Jobync asks for" />
  <img src="./docs/images/android-autopilot-2-reading.png" width="24%" alt="The autopilot reads each posting in the in-app browser; ones you can't apply to are marked Not sent with the posting's words" />
  <img src="./docs/images/android-autopilot-3-ready.png" width="24%" alt="A filled application, ready to send, with no questions asked" />
  <img src="./docs/images/android-autopilot-4-your-answers.png" width="24%" alt="Your answers: what Jobync fills on its own, editable any time" />
</p>

Tested on a Samsung Galaxy A26 from a fresh install: one tap to pick the resume, then search, judging, letters, forms and sending with no further taps. Live runs sent and confirmed applications to Block and Databricks.

### The user flow

```mermaid
sequenceDiagram
    actor U as You
    participant App as Jobync app
    participant Dev as On-device model
    participant Cloud as Gemini (Firebase AI Logic)
    participant Boards as Greenhouse / Lever / Ashby
    participant Form as Employer form (in-app browser)
    participant Notif as Notifications (Android)

    U->>App: Pick resume PDF (the only tap)
    App->>App: Read PDF on the device
    App->>Cloud: Build profile
    App->>Dev: Search plan from the resume (device first)
    App->>Cloud: Find hiring companies (Google Search grounding)
    App->>Boards: List open postings (public APIs)
    App->>App: Rank: titles, skills, where you can work, 2 per company
    loop Each posting
        App->>Form: Open the posting on screen
        App->>App: Guard (injection) and gates (citizenship, language)
        App->>Dev: Judge the fit, with the posting's own quotes
        alt Good fit (60%+)
            App->>Dev: Write the cover letter
            App->>Cloud: Tailor the resume
            App->>Form: Open the form and read every field
            App->>App: Fill from resume, setup answers, saved answers
            App->>Cloud: Resume facts the rules didn't settle (one call)
            App->>Dev: Saved answers in other words (device only)
            App->>Form: Attach PDFs, fill, press Submit
            opt Form emails a security code
                Notif-->>App: Code from Gmail / SMS / WhatsApp
                App->>Form: Enter the code, submit again
            end
            Form-->>App: Confirmation page
            App-->>U: Sent
        else Below threshold or can't apply truthfully
            App-->>U: Not sent, with the reason
        end
    end
    opt Something only you can answer
        App-->>U: One question, once; remembered for every form after
    end
```


Load your resume PDF once. After that Jobync searches, judges, writes and applies on its own, in the same in-app browser you use, so you watch every page it reads. The engine follows [ai-job-search](https://github.com/ai-job-search-dev/ai-job-search)'s `/scrape → /rank → /apply` pipeline, rebuilt for a phone with the judgement on the device:

| Step | What happens | Where it runs |
|---|---|---|
| Plan | Job titles and skills from your resume, by function, not one exact title | Device first |
| Discover | Companies hiring for those titles (Gemini with Google Search grounding), plus a vetted list of boards | Cloud, once per run |
| Collect | Open postings from Greenhouse, Lever and Ashby's public job APIs. No scraping, no sign-in | Public APIs |
| Rank | Title, skills, location and freshness; a role posted in many cities counts once | Code |
| Guard | Lines in a posting that address the AI, and invisible characters, are removed before any prompt | Code |
| Gate | Citizenship, clearance, sponsorship or a language your resume doesn't list: quoted back to you, never judged | Code |
| Judge | Worth applying, a stretch, or skip, with the posting's own sentence for every gap, marked on the live page | Device first |
| Write | The cover letter (fits the device's ~4k-token window) | Device first |
| Tailor | The resume (doesn't fit) | Cloud |
| Apply | Fills the form from facts in your resume, attaches the PDFs, sends, and waits for the employer's confirmation | Code |

### Answered once, remembered on the device

No questions up front. Right after the resume, Jobync starts exploring and fills forms from what the resume and each posting already say: where you can work (the country you live in, plus any status the resume states; sponsorship needed anywhere else, so it never claims a status you may not have), 18 or older, no government ties or clearance unless the resume says so, a start date of two weeks while your latest role is current, salary from the posting's own range or a market estimate for the role, privacy notices and background checks accepted, voluntary demographic questions declined, and "Not applicable" for scores you don't list. Postings you can't apply to truthfully (a citizenship requirement, a language you don't list) and fits below 60% are marked "not sent" with the reason, so nothing waits on you. You can change any of this under **Your answers**, never before a run.

Forms ask things a resume doesn't say outright: sponsorship, salary, years in a field, English level, consent to a privacy notice, "why us?". Jobync settles them in this order and asks you only what's left:

1. **Your resume, by rule:** contact details, links, current company and title, your city on a country list, and "have you worked at X before?" (yes only if X is on your resume).
2. **Your saved answers, by rule:** filed by topic, so "Will you now or in the future require sponsorship?" and "Do you need visa sponsorship?" share one answer, mapped to each form's own options ("No" → "No, I will not require sponsorship").
3. **Your resume, read by the model:** every remaining question on the form in one call (device first): years of experience, languages, a skill's level. Each answer it finds is **saved to your answer memory**, so the next form that asks it is answered by rule, with no model call. The more you apply, the fewer calls each form needs.
4. **Your saved answers in other words, on the device only:** paraphrased questions matched to what you told it before. This step never uses the cloud.
5. **Short written answers** ("In a sentence or two, how do you use AI in your work?") in your voice, only when your resume, profile or letter gives real material. Questions about your private life are asked, never invented.
6. **You, once.** Everything still open, from every application in the run, is gathered into one sheet. Answer it once; it's saved on the phone, and every application that waited for it is sent right away, with no further taps. That includes one standing choice: whether to also send good fits with some gaps (70% match or more).

**Security codes.** Some systems (Greenhouse among them) email a code after Submit and wait for it on the form. On Android, once you turn on notification access for Jobync, it reads that code from the Gmail, SMS or WhatsApp notification, types it into the form that asked, and finishes sending. It only takes a code from a message that names the employer, the application system or "your application", so a bank or login code arriving at the same moment is never used, and codes are kept in memory for 20 minutes, never saved. On iOS and the web, where apps can't read other apps' notifications, the panel shows a field to paste the code while the form waits ([`modules/verification-codes`](modules/verification-codes), [`verificationCode.ts`](src/autopilot/domain/verificationCode.ts)).

Two guards make unattended sending safe: the app checks that the page on screen is the posting it means to apply to (by the posting's id or title) before it touches a form, so a slow page or a redirect never gets the wrong application; and custom dropdowns (React-select on Greenhouse and others) are read and picked through the component itself, not by guessing at clicks.

What it still never does: sign in for you, touch a CAPTCHA, or send more than 15 applications a week. A posting is marked **Sent** only when the employer's page confirms it.

On the web the autopilot finds, judges and writes; a browser can't submit another site's form, so sending happens on Android and iOS. Set `EXPO_PUBLIC_AUTOPILOT_MODE=rehearse` to fill every form and leave the send button to the person.

The code is in [`src/autopilot`](src/autopilot): `domain/` holds the rules (application lifecycle, budget, gates, form planning, submit policy), `application/scoutRun.ts` runs one pass, and `infrastructure/` holds the job-board clients, the grounded discovery and the page scripts.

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
- [![GitHub](https://img.shields.io/badge/GitHub-Profile-%23808080?logo=github)](https://github.com/binnicordova)

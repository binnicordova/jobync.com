<p align="center"><img src="./assets/brand/aroo-lockup.svg" width="360" alt="Aroo" /></p>

# Aroo

**Aroo** is a Bloodhound pup who applies for jobs for you, from one resume: he reads each posting, judges the fit with the posting's own words, writes the letter, fills the form, sends it, and comes back to you only for what nobody else can answer.

Browsing yourself, Aroo reads the job posting you're looking at, compares it with your resume, and tells you whether it's worth your application: **worth applying**, **a stretch**, or **skip this one**, with the one thing to do next. Every gap it names comes with the posting's own words, so you can check it against the page instead of trusting the AI.

It runs on Android, iOS and the web from one Expo codebase, and it uses [Firebase AI Logic](https://firebase.google.com/docs/ai-logic) hybrid inference: the phone's or the browser's own model when there is one, Gemini in the cloud when there isn't.

<p align="center">
  <img src="./resources/store/ios/en/01-hero.png" width="19%" alt="A pup that applies for you" />
  <img src="./resources/store/ios/en/02-device-top.png" width="19%" alt="Every fit, marked in yellow" />
  <img src="./resources/store/ios/en/03-device-bottom.png" width="19%" alt="Your answers, kept on your phone" />
  <img src="./resources/store/ios/en/04-two-devices.png" width="19%" alt="See every step he took" />
  <img src="./resources/store/ios/en/05-no-device.png" width="19%" alt="He bays only when it is sent" />
</p>

## Meet Aroo

<p align="center">
  <img src="./docs/images/aroo-den.png" width="24%" alt="Aroo's den: three applications need you, the Open Alan button, and the last trail in three numbers: 6 sent, 3 found, 5 read" />
  <img src="./docs/images/aroo-evidence.png" width="24%" alt="On the trail: Aroo walks under a live posting whose matching lines are marked yellow, reading 5 of 8 with 2 found" />
  <img src="./docs/images/aroo-your-answers.png" width="24%" alt="Your answers: filled in from the resume, with Aroo perched on the sheet" />
  <img src="./docs/images/aroo-trail-log.png" width="24%" alt="The trail log: his firsts with the person, then every posting with a coloured status" />
</p>

<sub>Real captures from a Galaxy A26, with the rehearsal build's label and the system bars removed.</sub>

An autopilot that applies in your name has to be readable at a glance. So the agent has a body, and that body is the home screen: you see what the app is doing by looking at Aroo, the way Duolingo's lessons live around Duo.

Four rules keep him honest:

- **Every pose comes from a real event.** If a pose has nothing in the app behind it, he doesn't have it.
- **The bay means sent.** He bays, and a posting turns green **Sent**, only when the employer's page confirms the application. A filled form that wasn't sent is grey **Not sent**.
- **The words are the product's.** He has a body and a voice, never speech bubbles. Headlines are five words at most and buttons one to three; tests enforce both.
- **No guilt.** No streaks and no nagging. When the week's 15 applications are out, he sleeps.

| Aroo | When |
|---|---|
| Sniffs | Reading your resume, searching, reading a posting |
| Points | A good fit; the evidence is marked yellow on the live page |
| Walks past | A posting that doesn't fit, with the reason in its own words |
| Begs | A question only you can answer, or a security code |
| Growls | A posting with lines aimed at the AI, removed before judging |
| Bays | The employer confirmed the application |
| Fetches | A filled form handed to you (on the web, or in a rehearsal build) |
| Sleeps | The week's 15 applications are sent |

He lives in three places: his **den** (the home screen: what waits on you, the one button for it, and the last trail in three numbers), the **trail** (while a search runs he walks under the live page, so you watch every page he reads), and the **page** (when you browse yourself, he waits at the edge). His **trail log** tells each search from real milestones only, and keeps his firsts with you once: the first match, the first application sent.

He feels alive without asking to be looked after: he breathes, blinks at random, fidgets only while resting, and his ears hang on springs that lag behind every head move. Everything pauses in the background, and Reduce Motion gives still poses.

**The opening.** The launch screen is Aroo at rest, rendered from the same drawing, and the app's first frame lands on it exactly. If a search ended while you weren't looking, he replays it once on the way to his den: a sniff while **Read** counts up, a point for **Found**, a bay for **Sent**, each only when its number is above zero ([`opening.ts`](src/companion/domain/opening.ts)). Otherwise he greets you after hours away, or walks straight home. A tap skips it, it stays under 2.3 s, and Reduce Motion or a screen reader skips it entirely. A replayed bay still means an employer confirmed it: it only comes from the trail's sends.

The screens around him follow Apple's Human Interface Guidelines: the system font on one type scale, labels at three strengths of one ink, press feedback on touch-down, and critically damped springs. Every sheet shares one frame that rises with the keyboard frame by frame ([react-native-keyboard-controller](https://github.com/kirillzyusko/react-native-keyboard-controller)) and keeps clear of the status bar, the home indicator and Android's navigation bar. The code is in [`src/companion`](src/companion): `domain/` holds poses, cues and the story, pure and tested, and `application/fromAutopilot.ts` is the only file that reads the autopilot.

## Name, logo and colours

<p align="center">
  <img src="./assets/icon.png" width="14%" alt="The app icon: Aroo's profile head on the evidence yellow" />
  <img src="./assets/icon-dark.png" width="14%" alt="The dark icon: the same head on the system's dark ground" />
  <img src="./assets/adaptive-monochrome.png" width="14%" alt="The one-colour icon for themed and tinted modes: the ear stands apart by a gap" />
  <img src="./resources/store/android/feature-graphic-en.png" width="50%" alt="The Play feature graphic: the aroo wordmark, a pup that applies for you, and Aroo baying" />
</p>

- **The name** is his bay, the sound he makes only when an employer confirms an application. It replaced Jobync (hard to spell from hearing, lost among Job-plus-X names) and Hubert (hubert.ai is an AI that interviews candidates for employers). Package IDs and the URL scheme keep the old name so installs and links keep working.
- **The mark** is his profile head, because side-on is what reads as a bloodhound: the ear longer than his head and the dropped lip. In themed and tinted icons, where colour is stripped, those two shapes carry him alone.
- **The colours** each have one job: the near-black of his nose for text, the liver brown of his ear for what you press, the evidence yellow for the posting's own words and the icon's field, green only for Sent, red only for failures and stopping ([`colors.ts`](src/theme/colors.ts)).
- **One source.** [`scripts/pup-art.mjs`](scripts/pup-art.mjs) draws every icon, the launch image and the store art from the app's own rig ([`pupParts.tsx`](src/components/Pup/pupParts.tsx)), so artwork never drifts from the pup you see: `bun run generate:branding`. Store screenshots in English and Spanish live in [`resources/store`](resources/store).

## Aroo on a real phone and in Chrome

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

On-device inference is free and private, so Aroo can afford to check **every posting you open**. When Gemini Nano (Android, Chrome) or Apple Foundation Models (iOS) is available, the verdict appears on the Analyze button before you tap anything. The cloud is used only when you ask: for a posting too long for the local model, on a device without one, or to tailor your resume and cover letter.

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

Tested on a Samsung Galaxy A26: one tap to pick the resume, then search, judging, letters, forms and sending with no further taps. Live runs sent and confirmed applications to Block, Databricks, Brex, LastPass, Legion and Coinbase; Coinbase's security code came in through a Gmail notification and was typed into the form by Aroo.

### The user flow

```mermaid
sequenceDiagram
    actor U as You
    participant App as Aroo app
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


Load your resume PDF once. After that Aroo searches, judges, writes and applies on its own, in the same in-app browser you use, so you watch every page it reads. The engine follows [ai-job-search](https://github.com/ai-job-search-dev/ai-job-search)'s `/scrape → /rank → /apply` pipeline, rebuilt for a phone with the judgement on the device:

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

No questions up front. Right after the resume, Aroo starts exploring and fills forms from what the resume and each posting already say: where you can work (the country you live in, plus any status the resume states; sponsorship needed anywhere else, so it never claims a status you may not have), 18 or older, no government ties or clearance unless the resume says so, a start date of two weeks while your latest role is current, salary from the posting's own range or a market estimate for the role, privacy notices and background checks accepted, voluntary demographic questions declined, and "Not applicable" for scores you don't list. Postings you can't apply to truthfully (a citizenship requirement, a language you don't list) and fits below 60% are marked "not sent" with the reason, so nothing waits on you. You can change any of this under **Your answers**, never before a run.

Forms ask things a resume doesn't say outright: sponsorship, salary, years in a field, English level, consent to a privacy notice, "why us?". Aroo settles them in this order and asks you only what's left:

1. **Your resume, by rule:** contact details, links, current company and title, your city on a country list, and "have you worked at X before?" (yes only if X is on your resume).
2. **Your saved answers, by rule:** filed by topic, so "Will you now or in the future require sponsorship?" and "Do you need visa sponsorship?" share one answer, mapped to each form's own options ("No" → "No, I will not require sponsorship").
3. **Your resume and your standing facts, read by the model:** every remaining question on the form in one call (device first): years of experience, languages, a skill's level, and what follows from your setup answers for this role's country (sponsorship, work authorization, consents). It never states a work right your answers don't give: where they don't settle the country, it answers as someone who needs sponsorship there. Each answer it reads from the resume is **saved to your answer memory**, so the next form that asks it is answered by rule, with no model call. Answers that depend on the country, like sponsorship, are kept for that place only.
4. **Your saved answers in other words, on the device only:** paraphrased questions matched to what you told it before. This step never uses the cloud.
5. **Short written answers** ("In a sentence or two, how do you use AI in your work?") in your voice, only when your resume, profile or letter gives real material. Questions about your private life are asked, never invented.
6. **You, once.** Everything still open, from every application in the run, is gathered into one sheet. Answer it once; it's saved on the phone, and every application that waited for it is sent right away, with no further taps. That includes one standing choice: whether to also send good fits with some gaps (60% match or more by default).

Forms change as you fill them, so Aroo reads the form again after filling and answers questions that an earlier answer revealed ("If yes, which visa?"). If the form refuses a field after Send, it answers that field again and sends once more. It presses the form's own send button, never an "Apply" button above the form that only scrolls to it. Rows of a work or education history ("Title", "Company name", "Start date year") are read from your resume for each form, never from saved answers, because the same words mean a job in one section and a degree in the next.

**Security codes.** Some systems (Greenhouse among them) email a code after Submit and wait for it on the form. On Android, Aroo asks once, before the first search, for notification access; once it's on, Aroo reads that code from the Gmail, SMS or WhatsApp notification, types it into the form that asked, and finishes sending. It only takes a code from a message that names the employer, the application system or "your application", so a bank or login code arriving at the same moment is never used, and codes are kept in memory for 20 minutes, never saved. A field to paste the code is always there too, for an email that never notifies; on iOS and the web, where apps can't read other apps' notifications, that field is the way ([`modules/verification-codes`](modules/verification-codes), [`verificationCode.ts`](src/autopilot/domain/verificationCode.ts)). The email has to notify: with Gmail's **Important first** inbox, set **Settings → your account → Inbox section notifications** to **All new mail**, or a code Gmail doesn't mark important never shows up.

### He learns from what employers answer

On Android, with notification access, Aroo also reads the replies to applications he sent: an offer, an interview invite, a test, or a no. Fixed phrases decide on the phone, the verdict goes onto the application in the trail log, and the email's text is deleted ([`employerReply.ts`](src/autopilot/domain/employerReply.ts)). Each answer then teaches the next search: postings with the same role words, seniority, employer, job board and remote or on-site work move up after interviews and down after a no, and three weeks of silence counts as a small no ([`learning.ts`](src/autopilot/domain/learning.ts)). The lessons only reorder postings that already fit, with a capped pull, so a lucky reply can't take the search somewhere the resume doesn't go.

### He aims one level up

Your resume's current title tells Aroo where you are. Each run keeps a quarter of its picks for postings one level up (Senior to Staff or Lead, a title with no level to Senior), and your current level fills the rest; the next level takes more only when nothing else is left ([`careerStep.ts`](src/autopilot/domain/careerStep.ts)). Pay counts too: a posting whose published range sits above the salary you ask for (in the same currency) moves a little up, one whose whole range is under it a little down, and a posting that publishes no range is never dropped for it. It's the same reading of a posting's range that answers salary questions ([`pay.ts`](src/autopilot/domain/pay.ts)).

The trail log also lists the three skills recent postings ask for most that your resume doesn't show, each in one posting's own words. A skill shows once two postings ask for it; dealbreakers never count, and there are no reminders or streaks ([`skillsToGrow.ts`](src/autopilot/domain/skillsToGrow.ts)).

Two guards make unattended sending safe: the app checks that the page on screen is the posting it means to apply to (by the posting's id or title) before it touches a form, so a slow page or a redirect never gets the wrong application; and custom dropdowns (React-select on Greenhouse and others) are read and picked through the component itself, not by guessing at clicks.

What it still never does: sign in for you, touch a CAPTCHA, or send more than 15 applications a week. A posting is marked **Sent** only when the employer's page confirms it, in the page's fixed phrases or, in another language or wording, in a sentence the model quotes and the code finds on the page. A send the page never confirmed is never sent twice on its own: tap it to **Send again** once you've checked your email.

On the web the autopilot finds, judges and writes; a browser can't submit another site's form, so sending happens on Android and iOS. Set `EXPO_PUBLIC_AUTOPILOT_MODE=rehearse` for a build that fills every form and stops before Send; those postings show as **Not sent · Rehearsal build**.

The code is in [`src/autopilot`](src/autopilot): `domain/` holds the rules (application lifecycle, budget, gates, form planning, submit policy, learning, the career step, pay, skills to grow), `application/scoutRun.ts` runs one pass, and `infrastructure/` holds the job-board clients, the grounded discovery and the page scripts.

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
src/autopilot/              Search, judge, write and apply
  domain/                   Application lifecycle, budget, gates, form planning,
                            standing answers, answer memory, submit policy (pure)
  application/              One run (scoutRun), answering with the models, receipts
  infrastructure/           Job-board clients, discovery, page scripts
src/companion/              Aroo: poses, cues, the story and the opening (pure),
                            read from the autopilot in one anti-corruption file
modules/firebase-hybrid/    Local Expo module: Firebase AI Logic hybrid on Android
scripts/pup-art.mjs         Icons, launch image and store art from the pup's rig
assets/brand/               Logo masters: mark, one-colour mark, wordmark, lockup
resources/store/            Store screenshots (en, es) and the Play feature graphic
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

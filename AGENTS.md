# AGENTS.md

How to work on Aroo: what the product is, the decisions already made, and the rules that keep them. Read this before changing anything. When a change would break one of these rules, ask first.

## The product

**Aroo** is a Bloodhound pup who applies for jobs for the person, from one resume, on Android, iOS and the web, from one Expo codebase. He is not a mascot on top of the app: he is the agent and the home screen, the way Duo is Duolingo, and the app carries his name so people remember one name. People should remember the pup more than the app.

**Why the name.** "Aroo" is his bay, the sound he makes only when an employer confirms an application, so the name holds the product's strictest promise. It replaced Jobync (hard to spell from hearing, lost among Job-plus-X names) and Hubert (hubert.ai is an AI that interviews candidates for employers). Identifiers keep the old name (`com.jobync`, the `jobync.com` scheme, the EAS slug, storage keys, `data-jobync-*` page markers) so installs, links and updates keep working. Keep pursuit and detective imagery out of copy: the breed was used to hunt people, and Aroo follows the person's own scent toward jobs.

The autopilot finds postings, judges the fit with the posting's own words, writes the letter, fills the form and **sends it on its own**. It comes back to the person only for what nobody else can answer, and asks that once.

## Aroo: the AI pet agent

Four rules. Each one has a test or a single place in the code that holds it.

1. **Every pose comes from a real event.** You can name the autopilot event behind each pose. A pose, cue or story line with no event behind it doesn't ship.
2. **The bay means sent.** Aroo bays, and a posting turns green **Sent**, only when the employer's page confirms the application. Nothing else is green or "Ready". A rehearsal's filled form is grey **Not sent · Rehearsal build** and stays out of his story.
3. **The words are the product's.** No speech bubbles and no first person for Aroo. Copy is plain third-person product text: headlines of five words at most, buttons of one to three words (enforced in `src/components/Den/brief.test.ts`). Detail goes in the trail log or the screen-reader label, not on screen.
4. **No guilt.** No streaks, no nagging, no punishment for not applying. When the week's 15 applications are out, he sleeps.

| Pose | Event |
|---|---|
| Sniff (scent, air, trail) | Reading the resume, searching, reading a posting |
| Point | A good fit; the evidence is marked yellow on the live page |
| Walk past | A posting that doesn't fit, reason in its own words |
| Beg | A question only the person can answer, or a security code |
| Growl | A posting with lines aimed at the AI (removed before judging) |
| Bay | The employer confirmed the application |
| Fetch | A filled form handed over (web, or a rehearsal build) |
| Sleep | The weekly budget is spent |

He lives in three stages: the **den** (home: what waits on the person, one button, the last trail in three numbers), the **trail** (he walks under the live page during a search), and the **page** (the person browses; he waits at the edge). The **trail log** tells each search from real milestones and keeps his firsts once.

**The opening** (`src/companion/domain/opening.ts`, `useOpening`) is the walk from the launch screen to the den, and it obeys rule 1. The launch image is Aroo at rest rendered from the rig, and the first frame matches it (`src/constants/splash.json` holds the size for both `app.config.ts` and the stage). Its beats only replay the last trail the person hasn't seen (sniff for Read, point for Found, bay for Sent, each only above zero), or the greeting he already gives after hours away; with nothing new he walks straight home. A trail is told once: in the opening, or live when it ends with the app in front; one that loads late from storage is never counted as seen. A tap skips it, it stays under 2.3 s, it is silent, and Reduce Motion or a screen reader gets no beats. The resume sheet and the automatic search wait until he has landed.

He feels alive without asking to be looked after: breathing, random blinks, fidgets only at rest, ears on lagging springs. Loops pause in the background, Reduce Motion gives still poses, and he steps aside while the keyboard is up.

**New features give Aroo a role instead of adding chrome:** a pose earned by real state, a perch on a sheet, a line in the trail log.

## Design

- Simplicity over minimalism: the most important thing on a screen is the most obvious one. Cut text people don't need.
- Follow Apple's Human Interface Guidelines on every platform: `TYPE` (`src/theme/type.ts`) for type, `LABEL` (`src/theme/colors.ts`) for ink at three strengths, `Button` for actions, feedback on touch-down, critically damped springs (response 0.4 s).
- The app has one light palette: the status bar is dark and `userInterfaceStyle` is `light`, even when the phone is in dark mode.
- Each colour has one job (`src/theme/colors.ts`): his nose's ink for text, his ear's liver brown (`TINT`) for what you press or choose, the evidence yellow for the posting's own words and his scent (and the icon's field), green only for **Sent**, red only for failures and stopping. Don't tint buttons with his coat's rust: it sits at the error red's brightness and hue.
- Artwork has one source: the rig in `src/components/Pup/pupParts.tsx`. `scripts/pup-art.mjs` draws every app icon (iOS light, dark, tinted; Android adaptive and monochrome), the favicon, the notification icon, the launch image, the logo masters in `assets/brand/` and the store art from it. Change the drawing, then run `bun run generate:branding`; never hand-edit the PNGs. The mark is his profile head: side-on is what reads as a bloodhound, and in one-colour modes the ear and the dropped lip carry him alone.
- Every bottom sheet uses `Sheet` (`src/components/Sheet/Sheet.tsx`): it rises with the keyboard (`react-native-keyboard-controller`), keeps clear of the status bar, home indicator and navigation bar, and closes on a tap outside. Its insets are applied last; no caller overrides them. Inside a sheet, scroll with a plain `ScrollView` and `useTypedRowInView`, never a `KeyboardAwareScrollView` (the sheet already moves, so it would compensate twice).

## The autopilot's rules

**Send automatically.** Never add a "send it yourself" step. When a form comes back to the person, fix why (fill reliability, the answering brain), don't hand it over.

**Ask only what would mean inventing a fact.** Answer in this order: the resume by rule, the person's standing answers, saved answers, the models, then the person once, remembered for every later form. Optional fields nobody can settle stay empty; they are never a question.

**Never overclaim.** Never state a work right the standing answers don't give: where they don't settle the role's country, the person needs sponsorship there. Sponsorship and work-authorization answers are filed per place (`questionKey(question, place)`). Work and education history rows ("Title", "Company name", "Start date year") are read from the resume for each form, never from memory.

**Never send the wrong thing, or twice.**
- Check that the page on screen is the posting before touching a form.
- Press the form's own send button (inside the form, or after its last field), never an "Apply" button above it.
- Mark **Sent** only on the page's confirmation, in fixed phrases or a model-quoted sentence that the code finds on the page.
- A send the page never confirmed is never sent again automatically; **Send again** needs the person's confirmation.

**Learn from what employers answer, never from guesses.** Replies are read on the phone by fixed phrases (`src/autopilot/domain/employerReply.ts`): offer, interview, next step (a test) or declined, tied to a sent application only when the employer is named. Only the verdict is kept with the application. The lessons (`learning.ts`) move postings with the same role words, seniority, employer, board and remote or on-site work up or down; silence after 21 days counts as a small no. They reorder postings that already fit and are capped (±0.2 against a title's 0.6), so they never let in a posting the plan, the location or the person's work rights keep out. Market a learning claim only with what this loop does.

**Aim one level up, never instead of the current level.** `aimUp` (`careerStep.ts`) reads the level of the resume's current title with `levelOf` and adds next-level titles to the plan. `rankLeads` keeps at most a quarter of each run's picks (`NEXT_LEVEL_SHARE`) for postings one level up; they take more only when the current level has nothing left. The pay floor is the person's salary answer, read with the same range reading as salary answers (`pay.ts`): a published range above it lifts a posting by 0.05, a range wholly under it lowers it by 0.05, and no range or another currency changes nothing. A posting is never dropped for its pay. Skills to grow (`skillsToGrow.ts`) count only verified quotes from apply and stretch verdicts, never dealbreakers, and the trail log shows them as facts, never reminders. Market career growth only with what these do: never claim offers, raises or promotions.

**Never:** sign in for the person, touch a CAPTCHA or human check, send more than 15 applications a week, or type a code from a message that doesn't name the employer, the application system or "your application".

**Privacy.** The person's saved answers never go to the cloud (the memory model runs on the device only). Security codes stay in memory for 20 minutes. Employer replies wait in the app's private storage only from mail apps, only about an application, for at most 30 days; once Aroo reads them he keeps the verdict and deletes the text. Notification access is asked once, before the first search, with the reason first; a paste field always remains.

## Architecture

Domain-driven, with ports and adapters around the AI and the platform:

- `src/ai`: hybrid inference (device first, cloud fallback), independent of jobs.
- `src/career`: job fit, evidence, resume import.
- `src/autopilot`: `domain/` (pure rules: application lifecycle, budget, gates, form planning, standing answers, answer memory, submit policy, situations, employer replies, learning, career step, pay, skills to grow), `application/` (one run in `scoutRun.ts`, model answering, receipts), `infrastructure/` (job boards, discovery, page scripts injected into the WebView).
- `src/companion`: Aroo. `domain/` is pure (poses, cues, story, the opening); `application/fromAutopilot.ts` is the **only** file that reads the autopilot.
- `src/app`: route files only. Screens are components; state is jotai `atomWithStorage` with `getOnInit`.

**No duplication.** One reading of where an application stands (`situationOf` in `src/autopilot/domain/situation.ts`), one display map (`src/components/situationDisplay.ts`), one sheet frame, one source for code-reading access (`useCodeAccess`), one drawing of the pup (`pupParts.tsx`). Platform differences live in `*.web.ts(x)` adapters, never in screens (react-native-web, for one, reports a screen reader as always on; `useScreenReader.web.ts` answers for the web).

## Working on it

```sh
bun install
bun run testFinal       # Jest
bun run types           # tsc
bun run format:check    # Biome
bun run generate:branding   # icons, launch image and logo from the rig
```

- Tests sit next to the code (`Thing.test.ts`). Page scripts are tested in standalone JSDOM pages with a sped-up clock (`src/autopilot/infrastructure/fillScript.test.ts`), not with the `@jest-environment jsdom` docblock, which clashes with the React Native preset.
- `jest.setup.ts` mocks `react-native-keyboard-controller`.
- Commits follow Conventional Commits with a lowercase subject (`feat: add …`). The pre-commit hook runs Biome (including unsafe fixes) and the related tests.
- Code comments say why, in plain words.
- Git tracks the app and its final resources only: store screenshots in `resources/store`, logo masters in `assets/brand`. Generators, editors, research notes and agent tooling (`.claude/` is ignored) stay out of the repo.

## Testing on a real phone

- Applications are real. Run a test build with `EXPO_PUBLIC_AUTOPILOT_MODE=rehearse` on its own Metro port: in development the value comes from the Metro that serves the bundle, not from the transform cache. Confirm that Metro logged "Android Bundled" and that the den shows the **Rehearsal** label before any run. A live send needs the person's explicit OK.
- Never stop or reuse another session's Metro; another port may be serving a build that really sends.
- The Android dev app is a plain React Native debug build: its Metro port is baked in at build time. After a native change (icons, launch image, name), run `APP_VARIANT=development npx expo prebuild --platform android --no-install`, then rebuild with `./gradlew app:assembleDebug -PreactNativeDevServerPort=<port>` (the `RCT_METRO_PORT` variable doesn't set it) and `adb install -r`, which keeps the person's data.
- Start a phone Metro from a shell with its own `TMPDIR`. Several Metros on this folder share and corrupt the file-map cache, and the full crawl that follows runs out of memory. Don't start it through the browser preview tool either: its checks load the web root, which rebuilds the server renderer until Metro runs out of memory.
- A locked phone captures black: ask the person to unlock it, never enter the PIN.
- Captures for the stores or docs: rehearse mode only; paint out the Rehearsal label and the system bars; keep forms showing personal data (email, phone) and other companies' logos out of anything public. Let `screenrecord` end on its own `--time-limit`: stopping it early leaves a file that won't open.
- Security codes reach the app only through notifications: Aroo needs notification access, and the mail app must notify for new mail (Gmail's "Important first" inbox notifies only for important mail unless set to all).
- Never solve CAPTCHAs, and never type passwords or one-time codes on the person's behalf.

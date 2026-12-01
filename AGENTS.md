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

He feels alive without asking to be looked after: breathing, random blinks, fidgets only at rest, ears on lagging springs. Loops pause in the background, Reduce Motion gives still poses, and he steps aside while the keyboard is up.

**New features give Aroo a role instead of adding chrome:** a pose earned by real state, a perch on a sheet, a line in the trail log.

## Design

- Simplicity over minimalism: the most important thing on a screen is the most obvious one. Cut text people don't need.
- Follow Apple's Human Interface Guidelines on every platform: `TYPE` (`src/theme/type.ts`) for type, `LABEL` (`src/theme/colors.ts`) for ink at three strengths, `Button` for actions, feedback on touch-down, critically damped springs (response 0.4 s).
- The app has one light palette: the status bar is dark and `userInterfaceStyle` is `light`, even when the phone is in dark mode.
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

**Never:** sign in for the person, touch a CAPTCHA or human check, send more than 15 applications a week, or type a code from a message that doesn't name the employer, the application system or "your application".

**Privacy.** The person's saved answers never go to the cloud (the memory model runs on the device only). Security codes stay in memory for 20 minutes. Notification access is asked once, before the first search, with the reason first; a paste field always remains.

## Architecture

Domain-driven, with ports and adapters around the AI and the platform:

- `src/ai`: hybrid inference (device first, cloud fallback), independent of jobs.
- `src/career`: job fit, evidence, resume import.
- `src/autopilot`: `domain/` (pure rules: application lifecycle, budget, gates, form planning, standing answers, answer memory, submit policy, situations), `application/` (one run in `scoutRun.ts`, model answering, receipts), `infrastructure/` (job boards, discovery, page scripts injected into the WebView).
- `src/companion`: Aroo. `domain/` is pure (poses, cues, story); `application/fromAutopilot.ts` is the **only** file that reads the autopilot.
- `src/app`: route files only. Screens are components; state is jotai `atomWithStorage` with `getOnInit`.

**No duplication.** One reading of where an application stands (`situationOf` in `src/autopilot/domain/situation.ts`), one display map (`src/components/situationDisplay.ts`), one sheet frame, one source for code-reading access (`useCodeAccess`). Platform differences live in `*.web.ts(x)` adapters, never in screens.

## Working on it

```sh
bun install
bun run testFinal       # Jest
bun run types           # tsc
bun run format:check    # Biome
```

- Tests sit next to the code (`Thing.test.ts`). Page scripts are tested in standalone JSDOM pages with a sped-up clock (`src/autopilot/infrastructure/fillScript.test.ts`), not with the `@jest-environment jsdom` docblock, which clashes with the React Native preset.
- `jest.setup.ts` mocks `react-native-keyboard-controller`.
- Commits follow Conventional Commits with a lowercase subject (`feat: add …`). The pre-commit hook runs Biome (including unsafe fixes) and the related tests.
- Code comments say why, in plain words.

## Testing on a real phone

- Applications are real. Run a test build with `EXPO_PUBLIC_AUTOPILOT_MODE=rehearse` (inlined at bundle time) on its own Metro port, and confirm that Metro served the bundle before any run. A live send needs the person's explicit OK.
- Never stop or reuse another session's Metro; another port may be serving a build that really sends.
- The Android dev app is a plain React Native debug build: its Metro port is baked in at build time. After a native change, rebuild with `./gradlew app:assembleDebug -PreactNativeDevServerPort=<port>` (the `RCT_METRO_PORT` variable doesn't set it).
- Security codes reach the app only through notifications: Aroo needs notification access, and the mail app must notify for new mail (Gmail's "Important first" inbox notifies only for important mail unless set to all).
- Never solve CAPTCHAs, and never type passwords or one-time codes on the person's behalf.

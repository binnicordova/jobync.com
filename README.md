![JobYnc — AI Career Copilot](./resources/jobync-thumb.png)

# JobYnc — AI Career Copilot

**Your personal, AI-powered career strategist that bridges the gap between your professional potential and Applicant Tracking Systems (ATS).**

JobYnc is a mission-critical mobile application built with Expo and DeepSeek AI, engineered for responsibility and success. It transforms the overwhelming job application process into a structured, data-driven workflow, generating tailored, high-impact resumes and cover letters that command attention.

<p align="center">
  <img src="./resources/store_0.png" width="32%" />
  <img src="./resources/store_1.png" width="32%" />
  <img src="./resources/store_2.png" width="32%" />
</p>
<p align="center">
  <img src="./resources/store_3.png" width="32%" />
  <img src="./resources/store_4.png" width="32%" />
  <img src="./resources/store_5.png" width="32%" />
</p>
<p align="center">
  <img src="./resources/store_6.png" width="32%" />
  <img src="./resources/store_7.png" width="32%" />
</p>

## 🛡️ Professional & Trusted

JobYnc prioritizes your career growth with a mobile-first philosophy. We believe in high-fidelity analysis and precise document generation to ensure your application reflects the highest standards of professionalism.

## 🚀 Key Features

- **🔍 Intelligent Job Extraction**: A secure, integrated browser that identifies and parses job postings from major platforms like LinkedIn, Indeed, Greenhouse, and Lever instantly.
- **📊 Deep ATS Analysis**: Gain immediate insights with "Match Percentage" and ATS scoring. Our engine identifies critical gaps and provides actionable strategic advice.
- **✨ Strategic Tailoring**: Dynamically adapt your professional profile to match specific job requirements. Generate bespoke cover letters that resonate with hiring managers.
- **📄 High-Fidelity PDF Generation**: Enterprise-grade document rendering using LaTeX-inspired logic, delivering standard, clean, and professional PDFs.
- **🤖 DeepSeek Intelligence**: Leveraging advanced Large Language Models for sophisticated profile extraction and high-quality professional content.
- **📱 Mobile-Optimized Excellence**: Purpose-built for the modern professional on the move. Manage your entire application lifecycle with confidence from your phone.

## Quick start

1. Prerequisites:
- **Bun**: v1.1 or newer (Our recommended and favorite manager)
- **Node.js**: v20 or newer (LTS recommended)

1. Create your new app from my template (keeps `.github`, removes git history):

```sh
git clone --depth 1 https://github.com/binnicordova/jobync.git my-app && cd my-app && rm -rf .git && git init
```

> This is the recommended way for this repository template: you keep my AI Skills, prompts, and instruction files, and start your own fresh git repository with no previous commits.

If you use `create-expo --template`, some template files (including AI setup under `.github`) can be skipped:

```sh
bunx create-expo --template https://github.com/binnicordova/jobync
```
or use pnpx, npx, yarn...

2. Install dependencies:

```sh
bun install
```

3. Run and preview on your iPhone or Android device (scan the QR in Expo Go):

```sh
bun start
```
Download [Expo Go Android](https://play.google.com/store/apps/details?id=host.exp.exponent&hl=en_US) or
[Expo Go iPhone](https://apps.apple.com/us/app/expo-go/id982107779)

4. Optionally, launch on devices or emulators from the terminal:
- Press **i** to open on iOS simulator.
- Press **a** to open on Android emulator.
- Press **w** to open on web browser.

## TV Support (Apple TV & Android TV)

I've made this boilerplate safe for TV devices at runtime (notifications and background tasks are disabled). It supports:
- **Apple TV** (tvOS)
- **Android TV** and **Google TV**
- Compatible devices like **Fire TV**, **Nvidia Shield**, and **Chromecast with Google TV**, **Watch Onn TV**.

- Expo Go does not run on TV devices.
- Use a Development Build for TV testing.
- Keep using the same codebase for iOS, Android, Web, and TV.

Recommended TV flow:

```sh
bun install
bun ios # or bun android
```

Then select your TV simulator or device from your native tooling.

## Helpful commands

- **Preview on a device**: `bun run eas-preview`
- **Run component stories**: `bun run storybook:start`
- **Browse stories on the web**: `bun run storybook:web` 🌐
- **Run tests**: `bun run test`

## 📂 Project Structure (Screaming Architecture)

Our folder structure clearly communicates the intent and domain of the application:

- 📂 **Main code**: `src/`
- 📱 **App screens**: `src/app/` (Jobs browser, Analysis, etc.)
- 🧩 **Shared components**: `src/components/` (Button, AppBar, JobBottomSheet, etc.)
- 📦 **State management**: `src/stores/` (Global state using Jotai)
- 🎣 **Hooks**: `src/hooks/` (Custom logic)
- 🤖 **Services**: `src/services/` (DeepSeek, Document Generation, HTTP)
- 🎨 **Theme & Styles**: `src/theme/` and `src/styles/` (Design tokens)
- 📄 **Templates**: `src/templates/` (LaTeX and PDF layouts)

## 📡 Deployment

JobYnc uses **EAS (Expo Application Services)** for automated builds and updates:

**Build for Production:**
```sh
bun run build:prod
```

**Update over the Air (OTA):**
```sh
bun run update:prod
```

## 🖼️ Store Assets

Play Store / App Store listing assets live in `resources/`: screenshots (`store_0.png` – `store_7.png`), the `app-icon_512x512.png` store icon and the `feature-graphic_1024x500.png` feature graphic.

## Reset Project & Tools

**Reset the Project:**
To reset the project and remove all example code, run the following command:
```sh
bun run reset-project
```

**Generate Branding Assets:**
To generate all required app icons and store assets, simply provide a square `logo.png` or `logo.svg` (recommend 1024x1024) in the `scripts/` folder and run:
```sh
bun run generate:branding
```
This script asks you the image path, and automatically populates all different required sizes and splashes for Expo and the App/Play Stores.

## 🤖 AI Agent Skills & Automation

This boilerplate is uniquely optimized for **Agentic Workflows**. I've included **Specialized Agent Skills** (located in `.github/skills/`) that transform your AI assistant (Copilot, Cursor, etc.) from a simple completion tool into a domain expert that knows how to:

- 🚀 **Accelerate Development**: Use Context-Augmented Generation (RAG) to implement features based on this project's specific modular patterns.
- 🎯 **Enforce Standards**: Prevent the AI from hallucinating or using outdated libraries by anchoring it to our technical stack (Jotai, Expo Router, Biome).
- 🧹 **Automate Quality**: Handle repetitive tasks like unit test generation and README documentation via specialized prompt engineering.
- ⏱️ **Zero Research**: Eliminate the need for the AI to "guess" folder locations or configuration details.

### Cross-AI Compatibility
My Agent Skills and Prompts are precision-engineered for:
- ✅ **GitHub Copilot** (Optimized for `@workspace` and `#file` references)
- ✅ **Cursor** (Deep integration with `.cursorrules` and Composer)
- ✅ **Claude Dev / Roo Code** (High-autonomy agentic prompts)
- ✅ **Open Claude** (System-level instructions for zero-shot quality)
- ✅ **Windsurf** (Flow-based AI orchestration)

### How to use AI
You can manually trigger these AI powerups by typing "#" and selecting the prompt or skill. 

> **Pro Tip**: In advanced agents (like GitHub Copilot or Cursor), these skills are often **triggered automatically**. The agent scans your workspace, detects these instruction files, and applies them to its context window before you even ask.

```
#expo-architect       - Design modular systems using Screaming Architecture
#building-ui          - Create pixel-perfect Native UI with Atomic Design
#api-routes           - Build scalable Serverless API handlers
#deployment           - Orchestrate App Store & Play Store submissions
#upgrading-expo       - Handle SDK migrations and dependency conflict resolution
```

**Automation Prompts:**
```
#EXPO-RELEASE-NEXT-VERSION.prompt.md  - Automate versioning and changelogs
#EXPO-TEST-CREATE.prompt.md           - Generate 100% coverage unit tests
#EXPO-DOC-README-CREATE.prompt        - Self-documenting codebase updates
#CREATE-PR.prompt.md                  - Generate professional PR descriptions
```

## 📬 Support & Community

Jobync is actively developed to help the job seeker community.

Feel free to reach out if you have any questions or need support. Call [ +1 (650) 374-4225 ](tel:+16503744225) and ask for Binni Cordova.

Contact me:
- [![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-%230072b1?logo=linkedin)](https://www.linkedin.com/in/binnicordova)
- [![Calendar](https://img.shields.io/badge/Calendar-Book%20a%20Meeting-%23FF7F50?logo=google-calendar)](https://calendly.com/binnizenobiocordovaleandro/meet)
- [![GitHub](https://img.shields.io/badge/GitHub-Profile-%23808080?logo=github)](https://github.com/binnizenobiocordovaleandro)
- [![Email](https://img.shields.io/badge/Email-Send%20Mail-%23FF5722?logo=gmail)](mailto:binnizenobiocordovaleandro@gmail.com)
- [![Phone](https://img.shields.io/badge/Phone-Call-%234CAF50?logo=phone)](tel:+1-650-374-4225)





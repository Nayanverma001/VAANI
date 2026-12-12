# Vaani — Speak Any Language, Type Any Language

> **System-wide multilingual voice dictation for desktop** (`Electron + React 19 + WebGPU + Three.js`) — hold **Alt** in any app (WhatsApp, Gmail, VS Code, Word), speak naturally in Hindi, Hinglish, Tamil, Marathi, English, or 20 built-in languages, and clean formatted text lands straight at your cursor.

<p align="center">
  <img src="docs/media/vaani-demo.gif" alt="Vaani Desktop Interactive Demo — WebGPU ShapeWaves, Frosted Dropdowns, 3D Fracture Tab Transitions, History, Styles, and Dark/Light Modes" width="840" />
</p>

## Download & Install (Windows x64)

- **Latest Release (`v0.1.0`):** Download `Vaani-Setup-0.1.0-x64.exe` from [GitHub Releases](https://github.com/Nayanverma001/VAANI/releases).
- **Zero-Quota BYOK Setup:** Launch **Vaani**, open **Setup guide** (or **Settings -> Privacy and startup**), and click **Import .env keys** to encrypt your own `SARVAM_API_KEY`, `GROQ_API_KEY`, and `GEMINI_API_KEY` directly into the Windows Credential Manager / OS Keychain.

> [!WARNING]
> **Windows SmartScreen Notice (Unsigned `.exe`)**  
> `Vaani-Setup-0.1.0-x64.exe` is currently an **unsigned installer** (no commercial Authenticode certificate yet). Windows Defender SmartScreen will show *"Windows protected your PC"* on first launch:
> 1. Click **More info**
> 2. Click **Run anyway**  
> You can also inspect and build the installer directly from source via [`pnpm package:win`](#packaging-a-windows-installer-exe).

## Screenshots

| **Studio — Obsidian Dark (`WebGPU ShapeWaves`)** | **Studio — Slate Light** |
| :---: | :---: |
| ![Studio Obsidian Dark](docs/media/studio-dark.png) | ![Studio Slate Light](docs/media/studio-light.png) |

| **Custom Frosted `VaaniSelect` (Languages)** | **Settings Frosted Dropdown & Accent UI** |
| :---: | :---: |
| ![Studio Language Selector](docs/media/studio-language-dropdown.png) | ![Settings Frosted Dropdown](docs/media/dropdown-glass.png) |

| **3D Fracture Break-and-Rebuild Transition** | **Side-by-Side Multilingual History** |
| :---: | :---: |
| ![Fracture Tab Transition](docs/media/fracture-transition.png) | ![History Side by Side](docs/media/history.png) |

| **Custom Styles & Per-App Auto-Rules** | **Personal Dictionary & Auto-Learning** |
| :---: | :---: |
| ![Styles and App Rules](docs/media/styles.png) | ![Personal Dictionary](docs/media/dictionary.png) |

| **First-Run Onboarding Overlay** | **Wispr-Flow-Style Live Floating Pill** |
| :---: | :---: |
| ![Setup Guide Overlay](docs/media/onboarding.png) | ![Floating Waveform Pill](docs/media/floating-pill.png) |

## Why I Built This

Most dictation tools lock Indian and multilingual speakers behind tight word caps, strip natural Hinglish code-switching, or clutter workflows with forms. Vaani treats dictation as a responsive desktop instrument: hold **Alt**, speak as you think, and let tone-aware formatting paste reliably into whichever window holds your cursor.

## Features

- **System-Wide Dictation Anywhere:** Global push-to-talk or tap-to-toggle hotkeys (`Right Alt`, `Any Alt`, `Left Alt`, `F8`–`F10`, `Right Ctrl`, `Caps Lock`) powered by `uiohook-napi`, plus `Ctrl+Alt+Z` (`Cmd+Alt+Z`) clipboard-safe paste undo.
- **Floating Bottom Capsule (Wispr-Flow Style):** A discreet idle capsule (`showFloatingDock`) stays click-through until hovered or triggered, morphing into an Arctic Ice acoustic waveform with live language & style switching chips.
- **20 Built-In Languages + Same-as-Spoken Mode:** 11 Indian languages (Hindi, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, English) with native & Roman/Hinglish script support, plus Spanish, French, German, Portuguese, Italian, Arabic, Japanese, Korean, and Chinese.
- **Per-App Styles & Smart Cleanup:** Four built-in tones (`Casual`, `Formal`, `Professional`, `Exact words`), plain-language custom styles, automatic per-app rules (e.g., Casual Hinglish in WhatsApp, Professional English in Gmail), URL/email/number formatting, and `Raw` / `Light` / `Polished` cleanup levels.
- **Silence-Aware Long Speech Chunking:** Recordings longer than 24 seconds split automatically at quiet pauses (`splitWavIntoChunks`) and transcribe in parallel without clipping words.
- **Personal Dictionary & Inline Learning:** Add names, brands, and spellings manually, or edit past transcripts in History and save suggested corrections to your dictionary in one click.
- **Reliable Clipboard Paste & Offline Recovery:** App-aware clipboard settle/restore timings for Word, WhatsApp Web, Chrome, Gmail, and VS Code (`resolveAppPasteTimings`), backed by an in-memory offline retry queue (`retry-queue.ts`).
- **Interactive Motion & Hardware Instrument UI:** Deep Obsidian Carbon + Signal Crimson palette, persistent full-page React Bits WebGPU `<ShapeWaves />` field with automatic 2D canvas fallback, reactive Three.js Voice Orb with **Low-power visuals** toggle, 12-shard 3D fracture tab transitions, frosted `VaaniSelect` popovers, and smooth momentum wheel scrolling.
- **Private & Local-First Credentials:** Audio stays in memory only for transcription and is never written to disk; history, custom styles, and settings stay local in SQLite (`flow.sqlite`); API keys live encrypted in OS storage (`safeStorage`).

## Known Limitations

- **Unsigned Windows Binary (SmartScreen):** Releases are currently unsigned (`no code signing certificate`), triggering Windows SmartScreen warnings until an Authenticode certificate is configured.
- **Cloud API Keys Required (BYOK):** Live transcription and LLM cleanup currently require your own `SARVAM_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY` (no local on-device Whisper STT runtime bundled yet).
- **Network Dependency During Live Processing:** While offline recordings queue automatically in memory for later retry, speech transcription requires network access when processing runs.
- **Windows x64 Verified Only:** macOS `.dmg` packaging configuration exists in `apps/desktop/package.json`, but builds and OS Accessibility/Input Monitoring permissions have not been tested on Apple hardware yet.
- **`Caps Lock` OS State Behavior:** Using `Caps Lock` as the push-to-talk hotkey does not yet suppress OS capitalization state toggling.
- **Legacy GPU Fallback:** Systems without WebGPU (`navigator.gpu`) automatically fall back to Vaani's built-in 2D canvas wave renderer and can enable **Low-power visuals** in Settings to disable the 3D WebGL orb.

## Workspace Architecture

- [`packages/core`](packages/core) (`@flow/core`): Pure TypeScript domain engine—language registry, WAV encoder & silence chunker, hotkey state machine, dictionary replacements & learning, prompt builder, Sarvam/Groq/Gemini provider adapters & fallbacks, pipeline orchestrator, and eval harness.
- [`apps/desktop`](apps/desktop) (`@flow/desktop`): Electron + React 19 + Tailwind CSS v4 desktop application—SQLite storage (`node:sqlite`), encrypted secret store, global hotkeys (`uiohook-napi`), active window inspection (`koffi` on Windows / AppleScript on macOS), clipboard-safe insertion, tray controls, main instrument window, and transparent floating pill.
- [`scripts/eval`](scripts/eval): Automated 5-case multilingual accuracy, latency, and cost benchmark (`pnpm eval`).
- [`design`](design): Brand architecture and UI brief ([`DESIGN-BRIEF.md`](DESIGN-BRIEF.md)).
- [`docs/media`](docs/media): Verified walkthrough GIF and showcase screenshots rendered from the Electron build.

## Quick Start (Development)

### Prerequisites

- **Node.js** `22+` (verified on `v24.18.1`)
- **pnpm** (`10+` / `12+`)

### Setup

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Create your local .env from the template and add your keys
cp .env.example .env
# Fill in SARVAM_API_KEY, GROQ_API_KEY, and GEMINI_API_KEY

# 3. Launch the Vaani desktop app
pnpm dev
```

### Verification Commands

```bash
pnpm typecheck   # Strict TypeScript checks across @flow/core and @flow/desktop
pnpm lint        # ESLint across all packages
pnpm test        # Vitest unit & integration suite (core + desktop: 78 tests)
pnpm build       # Production tsc + electron-vite build
pnpm eval        # Run local provider benchmark (uses real keys in .env if present)
```

## Packaging a Windows Installer (`.exe`)

Packaged builds automatically exclude `.env`, `design/`, `tests/`, and `scripts/`, and never auto-load a `.env` file (`!app.isPackaged`).

```bash
# Build native NSIS Windows installer inside apps/desktop/release/
pnpm --filter @flow/desktop package:win
```

Output installer: `apps/desktop/release/Vaani-Setup-0.1.0-x64.exe`

**Sharing with testers / friends:**
1. Send `Vaani-Setup-0.1.0-x64.exe` (and share the SmartScreen *More info -> Run anyway* note since the installer is unsigned).
2. Share a test `.env` file privately (or have testers use their own Sarvam/Groq/Gemini keys).
3. In Vaani (**Onboarding** or **Settings -> Privacy and startup**), click **Import .env keys** and select the `.env` file. Vaani encrypts the keys straight into the Windows Credential Manager / OS Keychain.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Right Alt` / `Any Alt` *(configurable)* | Hold to speak or tap to toggle listening |
| `Ctrl+Alt+Z` *(Win)* / `Cmd+Alt+Z` *(Mac)* | Undo the most recent auto-pasted dictation |

## Provider Evaluation Snapshot

Results from [`scripts/eval/last-report.md`](scripts/eval/last-report.md) across the 5 built-in multilingual prompts (`Hindi->English`, `English filler removal`, `Tamil->Hinglish`, `Marathi->English`, `Hinglish cleanup`):

| Route | Runs OK | Avg Similarity | Avg Latency | Est. Cost / 100 Clips |
| --- | ---: | ---: | ---: | ---: |
| Route A (`Sarvam` STT + `Gemini 3.5 Flash-Lite`) | 5/5 | 87% | 3317 ms | $0.0118 (~Rs.1.00) |
| Route A/B Hybrid (`Sarvam` STT + `Groq Qwen`) | 5/5 | 61% | 481 ms | $0.0269 (~Rs.2.28) |
| Route B (`Groq Whisper` + `Groq Qwen`) | 5/5 | 62% | 331 ms | $0.0269 (~Rs.2.28) |

## Attributions

All UI, animation, 3D, font, and desktop system dependencies alongside their verified licenses are tracked in [`CREDITS.md`](CREDITS.md).

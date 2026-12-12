# Vaani — Speak Any Language, Type Any Language

Vaani is a calm, warm, system-wide voice instrument for desktop (Windows & macOS): speak naturally in Hindi, Hinglish, Tamil, Marathi, English, or 20 built-in languages and get clean, tone-matched text typed straight at your cursor in WhatsApp, Gmail, VS Code, Word, or any active app.

## Why I Built This

Most dictation tools lock Indian and multilingual speakers behind word caps, strip out natural Hinglish/code-switching, or scatter messy controls everywhere. Vaani focuses on doing one thing effortlessly: hold **Alt**, speak the way you naturally think, and watch clean, formatted text land right where your cursor sits—under one roof with zero word quotas.

## Features

- **System-Wide Dictation Anywhere:** Global push-to-talk or tap-to-toggle hotkeys (`Right Alt`, `Any Alt`, `Left Alt`, `F8`–`F10`, `Right Ctrl`, `Caps Lock`) powered by `uiohook-napi`, plus `Ctrl+Alt+Z` (`Cmd+Alt+Z`) paste undo.
- **Floating Bottom Capsule (Wispr-Flow Style):** A discreet idle capsule near the bottom of your screen (`showFloatingDock`) stays click-through until hovered or activated, morphing into a live teal acoustic waveform with active language & style chips.
- **20 Built-In Languages + Same-as-Spoken Mode:** 11 Indian languages (Hindi, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, English) with native & Roman/Hinglish script support, plus Spanish, French, German, Portuguese, Italian, Arabic, Japanese, Korean, and Chinese.
- **Per-App Styles & Smart Cleanup:** Four built-in tones (`Casual`, `Formal`, `Professional`, `Exact words`), plain-language custom styles, automatic per-app rules (e.g., Casual Hinglish in WhatsApp, Professional English in Gmail), URL/email/number formatting, and `Raw` / `Light` / `Polished` cleanup levels.
- **Silence-Aware Long Speech Chunking:** Recordings longer than 24 seconds are automatically split cleanly at quiet pauses (`splitWavIntoChunks`) and transcribed in parallel without cutting off mid-word.
- **Personal Dictionary & Inline Learning:** Add names, brands, and spellings manually, or edit past transcripts in History and save suggested corrections to your dictionary in one click.
- **Reliable Clipboard Paste & Offline Recovery:** Extended clipboard settle/restore windows for Word, WhatsApp Web, Chrome, Gmail, and VS Code (`resolveAppPasteTimings`), plus an offline recording queue (`retry-queue.ts`) so speech never disappears when Wi-Fi drops.
- **Hero 3D Voice Orb & Battery Saver:** Reactive 3D WebGL instrument (`three` + `@react-three/fiber`) with Warm Obsidian Dark & Khadi Light themes, automatic pause when backgrounded, and a 2D Low-Power toggle.
- **Private & Local-First Credentials:** Recordings are kept in memory and discarded after transcription. History and settings stay in a local SQLite database (`flow.sqlite`). Zero plaintext API key forms in the UI—keys are encrypted using the OS Keychain (`safeStorage` via `EncryptedSecretStore`).

## Workspace Architecture

- [`packages/core`](packages/core) (`@flow/core`): Pure TypeScript domain engine—language registry, WAV encoder & silence chunker, hotkey state machine, dictionary replacements & learning, prompt builder, Sarvam/Groq/Gemini provider adapters & fallbacks, pipeline orchestrator, and eval harness.
- [`apps/desktop`](apps/desktop) (`@flow/desktop`): Electron + React 19 + Tailwind CSS v4 desktop application—SQLite storage (`node:sqlite`), encrypted secret store, global hotkeys (`uiohook-napi`), active window inspection (`koffi` on Windows / AppleScript on macOS), clipboard-safe text insertion, tray controls, main instrument window, and transparent floating pill.
- [`scripts/eval`](scripts/eval): Automated 5-case multilingual accuracy, latency, and cost benchmark (`pnpm eval`).
- [`design`](design): Brand proposals, Concept A (`Shiro-Wave`) SVGs, and visual references (`DESIGN-BRIEF.md`, `CREDITS.md`).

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
pnpm test        # Vitest unit & integration suite (core + desktop)
pnpm build       # Production tsc + electron-vite build
pnpm eval        # Run local provider benchmark (uses real keys in .env if present)
```

## Packaging a Windows Installer (`.exe`)

Packaged builds automatically exclude `.env`, `design/`, `tests/`, and `scripts/`, and never auto-load a `.env` file (`!app.isPackaged`).

```bash
# Build native NSIS Windows installer inside apps/desktop/release/
pnpm package:win
```

Output installer: `apps/desktop/release/Vaani-Setup-0.1.0-x64.exe`

**Sharing with testers / friends:**
1. Send them `Vaani-Setup-0.1.0-x64.exe` to install and launch **Vaani**.
2. Share your test `.env` file privately (or let them use their own Sarvam/Groq/Gemini keys).
3. In Vaani (**Onboarding** or **Settings -> Privacy & Startup**), click **Import .env Keys** and select the `.env` file. Vaani encrypts the keys straight into the Windows Credential Manager / OS Keychain.

*(macOS bundling config targeting `.dmg` is also configured in [`apps/desktop/package.json`](apps/desktop/package.json) via `pnpm --filter @flow/desktop package:mac`, requiring a macOS build host for native signing/DMG creation.)*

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

# Vaani — Speak Any Language, Type Any Language

> **System-wide multilingual voice dictation for desktop** (`Electron + React 19 + WebGPU + Three.js`) — hold **Alt** in any app (WhatsApp, Gmail, VS Code, Word), speak naturally in Hindi, Hinglish, Tamil, Marathi, English, or any of 20 built-in languages, and clean formatted text lands straight at your cursor.

<p align="center">
  <img src="docs/media/vaani-demo.gif" alt="Vaani v0.4.0 Launch Showcase — Dark Aurora UI, Real-Time Shaders, Live Dictation, 20 Languages, Clarity Explain & Meeting Interpreter" width="860" />
</p>

<p align="center">
  <img src="docs/media/vaani-themes-orbs.gif" alt="Vaani Studio Dark Shaders & Customizer — Shape Waves, Lightfall Warp, Soft Aurora, Glyph Orb, Custom Wallpapers & 3D Orbs" width="860" />
</p>

---

## Download & Install (Windows x64)

- **Latest Release (`v0.4.1`):** Download `Vaani-Setup-0.4.1-x64.exe` from [GitHub Releases](https://github.com/Nayanverma001/VAANI/releases).
- **Zero-Quota BYOK Setup:** Launch **Vaani**, open **Settings -> Privacy and startup**, and click **Import .env keys** to encrypt your own `SARVAM_API_KEY`, `GROQ_API_KEY`, and `GEMINI_API_KEY` directly into the Windows Credential Manager / OS Keychain. Or switch to **Offline (Local)** routing to run with your local Whisper + Ollama server (zero API key required).

> [!WARNING]
> **Windows SmartScreen Notice (Unsigned `.exe`)**  
> `Vaani-Setup-0.4.1-x64.exe` is currently an **unsigned installer** (no commercial Authenticode certificate yet). Windows Defender SmartScreen will show *"Windows protected your PC"* on first launch:
> 1. Click **More info**
> 2. Click **Run anyway**  
> You can also inspect and build the installer directly from source via [`pnpm package:win`](#packaging-a-windows-installer-exe).

---

## What's New in `v0.4.0`

- **Clarity Explainer (`Ctrl+Shift+E`):** Highlight confusing English, legal clauses, emails, or jargon in any app and press `Ctrl+Shift+E` for a sleek non-focusing card explaining it clearly in **Hinglish**, **Hindi**, **Plain**, or **Simple** mode — plus a built-in **Quick Explain** scratchpad that clears automatically when closed.
- **Live Autocorrect (100% Local in RAM):** Fixes common English typos and contractions (`dont` -> `don't`, `cant` -> `can't`) automatically as you type with zero API calls. Auto-skips IDEs, terminals, and Hinglish, and lets you press `Backspace` right after a fix to restore your original word.
- **Speech Engine Routing:** Switch instantly between **Smart Default**, **India-First (Sarvam)**, **Speed-First (Groq)**, and **Offline (Local)** (local Whisper + Ollama — zero API key needed).
- **Meeting Interpreter Upgrades:** Echo bleed suppression, isolated outgoing virtual mic device, pitch-based speaker gender detection with gender-matched voices, low-latency streaming playback fixes, and RAM-only live captions.
- **Custom Wallpaper & Custom Font Uploads:** Drop any wallpaper image with live blur/dim sliders, upload your own `.ttf` / `.otf` / `.woff` / `.woff2` font (max 8 MB), and pick from **4 themes**, **7 accents**, **6 animated shaders**, **3 interactive Voice Orbs**, and **8 built-in typography presets**.
- **High-Quality Dark UI Overhaul:** Crisp obsidian glass surfaces, widened Studio hero layout, hover-only vertical arc navigation bar, and refined frosted dropdowns across every view.

---

## Screenshots Showcase

### Studio Shaders, Orbs & Custom Wallpapers

| **Shape Waves (`Vaani` Cutout)** | **Lightfall Warp** |
| :---: | :---: |
| ![Vaani Shape Waves](docs/media/s10-shapewaves.jpg) | ![Vaani Lightfall Warp](docs/media/s11-lightfall.jpg) |

| **Soft Aurora** | **Glyph Orb (ASCII Eclipse)** |
| :---: | :---: |
| ![Vaani Soft Aurora](docs/media/s09-aurora.jpg) | ![Vaani Glyph Orb](docs/media/s08-glyph-orb.jpg) |

| **Custom Wallpaper Studio (F40)** | **Clarity Explainer (`Ctrl+Shift+E`)** |
| :---: | :---: |
| ![Vaani Custom Wallpaper](docs/media/s07-studio-f40.jpg) | ![Vaani Clarity Explainer](docs/media/s05-clarity.jpg) |

### Controls, Customization & Workspace Views

| **Shortcut, Routing & Live Autocorrect** | **Appearance, Themes, Shaders & Wallpaper** |
| :---: | :---: |
| ![Shortcut and Routing](docs/media/s01-routing.jpg) | ![Appearance Settings](docs/media/s03-appearance.jpg) |

| **Fonts, Voice Orbs & Clarity Settings** | **Meeting Interpreter & Privacy Keychain** |
| :---: | :---: |
| ![Fonts and Orbs](docs/media/s02-fonts-orbs.jpg) | ![Meeting and Privacy](docs/media/s04-privacy.jpg) |

| **Styles & Automatic App Rules** | **Personal Dictionary & History** |
| :---: | :---: |
| ![Styles and App Rules](docs/media/s06-styles.jpg) | ![Dictionary](docs/media/dictionary.png)<br/><br/>![History](docs/media/history.png) |

---

## Why I Built This

Most dictation tools lock Indian and multilingual speakers behind tight word caps, strip natural Hinglish code-switching, or clutter workflows with heavy Chrome frames. Vaani treats dictation as a responsive desktop instrument: hold **Alt**, speak as you think, and let tone-aware formatting paste reliably right where your cursor is — in your own chosen visual studio.

---

## Core Features

- **System-Wide Dictation Anywhere:** Global push-to-talk or tap-to-toggle hotkeys (`Right Alt`, `Any Alt`, `Left Alt`, `F8`–`F10`, `Right Ctrl`, `Caps Lock`) powered by `uiohook-napi`, plus `Ctrl+Alt+Z` (`Cmd+Alt+Z`) clipboard-safe paste undo.
- **Clarity Explainer (`Ctrl+Shift+E`):** Highlight confusing text anywhere on your desktop and get an instant plain-language breakdown in **Hinglish**, **Hindi**, **Plain**, or **Simple** tone — memory-only, sensitive-app guarded, clipboard restored automatically.
- **Live Autocorrect (Zero API):** Local RAM-only typo and contraction correction with IDE/terminal/Hinglish exclusion and one-key `Backspace` undo.
- **Meeting Interpreter (`Transcribe` · `Interpret Captions` · `Interpret + Voice`):** Real-time dual-track capture (`Me` mic + `Others` WASAPI/PipeWire loopback with PID echo exclusion), live bilingual captions, `Alt+M` important-phrase tagging, gender-matched voices, and RAM-only cleanup.
- **Speech Engine Routing:** **Smart Default** (Sarvam + Gemini/Groq fallback), **India-First (Sarvam)**, **Speed-First (Groq)**, and **Offline (Local)** (Whisper + Ollama).
- **20 Built-In Languages + Same-as-Spoken Mode:** 11 Indian languages (Hindi, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, English) with native & Roman/Hinglish script output, alongside Spanish, French, German, Portuguese, Italian, Arabic, Japanese, Korean, and Chinese.
- **Per-App Styles & Smart Cleanup:** Four built-in tones (`Casual`, `Formal`, `Professional`, `Exact words`), plain-language custom styles, automatic per-app rules (e.g., Casual Hinglish in WhatsApp, Professional English in Gmail), and `Raw` / `Light` / `Polished` cleanup levels.
- **Personal Dictionary & Auto-Learning:** Add names, brands, and spellings manually, or edit past transcripts in History and save suggested corrections in one click.
- **Private & Local-First Credentials:** Audio stays strictly in memory while recording/transcribing; history, custom styles, and settings live locally in SQLite (`flow.sqlite`); API keys stay encrypted inside OS Credential Manager (`safeStorage`).

---

## Known Limitations

- **Unsigned Windows Binary (SmartScreen):** Releases are currently unsigned (`no code signing certificate`), triggering Windows SmartScreen warnings until an Authenticode certificate is configured.
- **Cloud API Keys for Hosted Routes (BYOK):** Cloud routes (`Smart`, `Sarvam`, `Groq`) require your own `SARVAM_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY`. Use **Offline (Local)** routing if you already run a local Whisper + Ollama server.
- **Network Dependency for Cloud Routes:** While offline recordings queue automatically in memory for later retry, cloud speech transcription requires network access when processing runs.
- **Windows x64 Verified Only:** macOS `.dmg` packaging configuration exists in [`apps/desktop/package.json`](apps/desktop/package.json), but macOS builds and Apple Input Monitoring permissions have not been tested on Apple hardware yet. On macOS, native PID-excluded system loopback (`loopback-capture`) is not supported and falls back to browser loopback capture.
- **Sarvam TTS Language Scope:** Live spoken voice output currently supports Indian languages and English (`en`, `hi`, `mr`, `ta`, `te`, `gu`, `bn`, `kn`, `ml`, `pa`, `od`); European/East Asian target languages stay in live interpreted caption mode automatically.
- **`Caps Lock` OS State Behavior:** Using `Caps Lock` as the push-to-talk hotkey does not yet suppress OS capitalization state toggling.
- **Legacy GPU Fallback:** Systems without WebGPU (`navigator.gpu`) automatically fall back to Vaani's built-in 2D canvas wave renderer and can enable **Low-power visuals** in Settings.

---

## Workspace Architecture

- [`packages/core`](packages/core) (`@flow/core`): Pure TypeScript domain engine — language registry, WAV encoder & silence chunker, hotkey state machine, dictionary replacements & learning, prompt builder, Sarvam/Groq/Gemini provider adapters & fallbacks, pipeline orchestrator, settings normalization, and eval harness.
- [`apps/desktop`](apps/desktop) (`@flow/desktop`): Electron + React 19 + Tailwind CSS v4 desktop application — SQLite storage (`node:sqlite`), encrypted secret store, global hotkeys (`uiohook-napi`), active window inspection (`koffi` on Windows / AppleScript on macOS), loopback capture, clipboard-safe insertion, tray controls, main Studio window, and floating capsule window.
- [`promo`](promo): Remotion launch film compositions (`VaaniUserLaunch`, `VaaniAuroraLaunch`, `VaaniCinetic16x9`, `VaaniOfficial16x9`, `VaaniJustSpeak`).
- [`scripts/eval`](scripts/eval): Automated 5-case multilingual accuracy, latency, and cost benchmark (`pnpm eval`).
- [`docs/media`](docs/media): Dark showcase GIFs and high-resolution screenshots captured directly from the Electron desktop build.

---

## Quick Start (Development)

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Create your local .env from the template and add your keys
cp .env.example .env

# 3. Launch the Vaani desktop app
pnpm dev
```

### Verification Commands

```bash
pnpm typecheck   # Strict TypeScript checks across @flow/core and @flow/desktop
pnpm lint        # ESLint across all workspace packages
pnpm test        # Vitest unit & integration suite (core + desktop: 139 tests)
pnpm build       # Production tsc + electron-vite build
pnpm eval        # Run local provider benchmark (uses real keys in .env if present)
```

---

## Packaging a Windows Installer (`.exe`)

Packaged builds automatically exclude `.env`, `design/`, `tests/`, and `scripts/`, and never auto-load a `.env` file (`!app.isPackaged`).

```bash
pnpm package:win
```

Output installer: `apps/desktop/release/Vaani-Setup-0.4.1-x64.exe`

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Right Alt` / `Any Alt` *(configurable)* | Hold to speak or tap to toggle listening |
| `Ctrl+Shift+E` *(configurable)* | Open Clarity Explainer on currently selected text |
| `Alt+M` *(configurable, during active meeting)* | Mark latest live meeting phrase as Important |
| `Esc` *(while Clarity card is open)* | Dismiss the floating Clarity overlay |
| `Ctrl+Alt+Z` *(Win)* / `Cmd+Alt+Z` *(Mac)* | Undo the most recent auto-pasted dictation |
| `Ctrl+B` / `Cmd+B` | Expand or collapse the vertical Arc navigation sidebar |

---

## Attributions

All UI, animation, 3D, font, and desktop system dependencies alongside their verified licenses are tracked in [`CREDITS.md`](CREDITS.md).

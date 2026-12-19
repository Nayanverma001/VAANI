# Vaani — Speak Any Language, Type Any Language

> **System-wide multilingual voice dictation for desktop** (`Electron + React 19 + WebGPU + Three.js`) — hold **Alt** in any app (WhatsApp, Gmail, VS Code, Word), speak naturally in Hindi, Hinglish, Tamil, Marathi, English, or any of 20 built-in languages, and clean formatted text lands straight at your cursor.

<p align="center">
  <img src="docs/media/vaani-demo.gif" alt="Vaani v0.2.0 Interactive Tour — ShapeWaves Backdrop, Middle-Left Vertical Arc Scroll Sidebar, Frosted Menus, History, Dictionary, Styles, Settings, and Theme Switching" width="840" />
</p>

<p align="center">
  <img src="docs/media/vaani-themes-orbs.gif" alt="Vaani Live Visual Customizer — 4 Color Themes, 6 Animated Shaders, Interactive Wireframe & Fog Orbs, and 5 Offline Font Presets" width="840" />
</p>

---

## Download & Install (Windows x64)

- **Latest Release (`v0.3.0`):** Download `Vaani-Setup-0.3.0-x64.exe` from [GitHub Releases](https://github.com/Nayanverma001/VAANI/releases).
- **Zero-Quota BYOK Setup:** Launch **Vaani**, open **Setup guide** (or **Settings -> Privacy and startup**), and click **Import .env keys** to encrypt your own `SARVAM_API_KEY`, `GROQ_API_KEY`, and `GEMINI_API_KEY` directly into the Windows Credential Manager / OS Keychain.

> [!WARNING]
> **Windows SmartScreen Notice (Unsigned `.exe`)**  
> `Vaani-Setup-0.3.0-x64.exe` is currently an **unsigned installer** (no commercial Authenticode certificate yet). Windows Defender SmartScreen will show *"Windows protected your PC"* on first launch:
> 1. Click **More info**
> 2. Click **Run anyway**  
> You can also inspect and build the installer directly from source via [`pnpm package:win`](#packaging-a-windows-installer-exe).

---

## What's New in `v0.3.0`

- **Vaani Samjhao Mode (`Alt+Q` Global Explainer):** Highlight confusing English, legal clauses, emails, or jargon in any app and press `Alt+Q` for a sleek non-focusing card explaining it clearly in **Hinglish**, **Saral Hindi**, **Simple English**, or **ELI5**, with streaming answers, voice/text follow-ups, sensitive-app guard, and clipboard-safe restore.
- **Vaani Meeting Interpreter (`Transcribe` · `Interpret Captions` · `Interpret + Voice`):** Real-time dual-track capture (`Me` mic + `Others` WASAPI/PipeWire loopback with Vaani PID echo exclusion), live bilingual captions overlay, `Alt+M` important-phrase bookmarking, consent-gated session temporary voice cloning, and strict RAM-only audio cleanup unless you explicitly save/export notes.
- **Hover-Only Minimal Sidebar & Expanded Typography:** Middle-left vertical arc capsule expands smoothly on hover without persistent toggle clutter, paired with widened hero spacing and 3 new offline display fonts (`Jim Nightshade`, `Edu VIC WA NT Hand`, `Story Script`).

## What's New in `v0.2.0`

- **Hover-to-Open Middle-Left Vertical Arc Scroll Sidebar (`Ctrl+B`):** Rests unobtrusively as a sleek 5-dot capsule on the left viewport center, expands smoothly on hover into orbital navigation (`Studio`, `History`, `Dictionary`, `Styles`, `Settings`), and supports optional pinning.
- **4 Hand-Crafted Themes + Accent Color Studio:** `Arctic Daylight`, `Warm Cream`, `Ocean Mist`, `Obsidian Night`, `Follow OS`, 7 curated accent swatches, and a custom hex color picker.
- **6 Real-Time Animated Backdrops:** WebGPU **Shape Waves** (`Vaani` carved typography with cursor splashes + automatic 2D fallback), **Soft Aurora**, **Lightfall Warp**, **Star Burst**, **Glyph Orb**, and matte **Clean Canvas**.
- **3 Interactive Voice Orb Styles:** Switch between the harmonic **Aura Ring**, drag-to-spin 3D **Wireframe Ball**, and WebGL2 volumetric **Fog Sphere** directly from Studio or Settings.
- **8 Bundled Offline Typography Presets:** `Eleven & Lobster`, `Instrument Studio`, `Playfair Serif`, `Space Grotesk`, `Syne Kinetic`, `Jim Nightshade`, `Edu Hand`, and `Story Script` (plus offline Devanagari, Tamil, and monospace fonts).
- **Elevated Studio Centerpiece:** Borderless gradient `Vaani` wordmark over a soft ambient radial aura with instant quick-switch pills along the top Studio bar.

---

## Screenshots Showcase

### Studio Themes, Shaders & Interactive Voice Orbs

| **Arctic Daylight · Shape Waves · Aura Ring** | **Warm Cream · Soft Aurora · Wireframe Ball (`Playfair Serif`)** |
| :---: | :---: |
| ![Studio Arctic Daylight](docs/media/studio-daylight.png) | ![Studio Warm Cream Wireframe](docs/media/studio-paper-wireframe.png) |

| **Ocean Mist · Star Burst · Fog Sphere (`Space Grotesk`)** | **Obsidian Night · Lightfall Warp (`Syne Kinetic`)** |
| :---: | :---: |
| ![Studio Ocean Mist Fog](docs/media/studio-ocean-fog.png) | ![Studio Obsidian Night Lightfall](docs/media/studio-dark-lightfall.png) |

| **Glyph Orb ASCII Backdrop · Fog Sphere** | **Collapsed Vertical Arc Pill (`Ctrl+B`)** |
| :---: | :---: |
| ![Studio Glyph Orb](docs/media/studio-glyph-orb.png) | ![Collapsed Vertical Arc Pill](docs/media/studio-sidebar-collapsed.png) |

### Controls, Customization & Workspace Views

| **Studio Language Selector (`VaaniSelect`)** | **Frosted Global Hotkey Menu** |
| :---: | :---: |
| ![Studio Language Selector](docs/media/studio-language-dropdown.png) | ![Settings Frosted Dropdown](docs/media/dropdown-glass.png) |

| **Themes, Accents & Shader Picker** | **Typography (`8` Fonts) & Orb (`3` Styles) Picker** |
| :---: | :---: |
| ![Appearance Settings](docs/media/settings-appearance.png) | ![Fonts and Orbs Settings](docs/media/settings-fonts-orbs.png) |

| **Side-by-Side Multilingual History** | **Personal Dictionary & Auto-Learning** |
| :---: | :---: |
| ![History Side by Side](docs/media/history.png) | ![Personal Dictionary](docs/media/dictionary.png) |

| **Custom Styles & Per-App Auto-Rules** | **First-Run Setup & Live Floating Pill** |
| :---: | :---: |
| ![Styles and App Rules](docs/media/styles.png) | ![Onboarding Setup Guide](docs/media/onboarding.png)<br/><br/>![Wispr-Flow Floating Pill](docs/media/floating-pill.png) |

---

## Why I Built This

Most dictation tools lock Indian and multilingual speakers behind tight word caps, strip natural Hinglish code-switching, or clutter workflows with heavy Chrome frames. Vaani treats dictation as a responsive desktop instrument: hold **Alt**, speak as you think, and let tone-aware formatting paste reliably right where your cursor is — in your own chosen visual studio.

---

## Core Features

- **System-Wide Dictation Anywhere:** Global push-to-talk or tap-to-toggle hotkeys (`Right Alt`, `Any Alt`, `Left Alt`, `F8`–`F10`, `Right Ctrl`, `Caps Lock`) powered by `uiohook-napi`, plus `Ctrl+Alt+Z` (`Cmd+Alt+Z`) clipboard-safe paste undo.
- **Samjhao Mode (`Alt+Q` Global Plain-Language Explainer):** Highlight any confusing legalese, email, jargon, or technical text in any desktop app and press `Alt+Q` (configurable) to pop up a non-focusing card explaining it cleanly in **Hinglish**, **Saral Hindi**, **Simple English**, or **Bachche ko samjhao** (`ELI5`), with streaming answers, word breakdowns, instant cached level-switching, and text/voice follow-ups.
- **Meeting Interpreter (`Transcribe` · `Interpret Captions` · `Interpret + Voice`):** Real-time dual-track capture (`Me` microphone + `Others` WASAPI/PipeWire loopback with Vaani PID echo exclusion), context-aware translation into your target language/script, live non-focusing captions overlay with speaker clustering, `Alt+M` important-phrase tagging, local headphone playback (`bulbul:v4-flash` / opt-in session-only temporary cloning), structured summaries, and opt-in Save/Markdown/PDF export.
- **Floating Bottom Capsule (Wispr-Flow Style):** A sleek click-through bottom dock (`showFloatingDock`) wakes into a live acoustic waveform capsule with quick script & tone chips while speaking.
- **20 Built-In Languages + Same-as-Spoken Mode:** 11 Indian languages (Hindi, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, English) with native & Roman/Hinglish script output, alongside Spanish, French, German, Portuguese, Italian, Arabic, Japanese, Korean, and Chinese.
- **Per-App Styles & Smart Cleanup:** Four built-in tones (`Casual`, `Formal`, `Professional`, `Exact words`), plain-language custom styles, automatic per-app rules (e.g., Casual Hinglish in WhatsApp, Professional English in Gmail), URL/email/number formatting, and `Raw` / `Light` / `Polished` cleanup levels.
- **Silence-Aware Long Speech Chunking:** Recordings longer than 24 seconds split automatically at quiet pauses (`splitWavIntoChunks`) and transcribe without clipping words.
- **Personal Dictionary & Inline Learning:** Add names, brands, and spellings manually, or edit past transcripts in History and save suggested corrections to your dictionary in one click.
- **Reliable Clipboard Paste & Offline Recovery:** App-aware clipboard settle/restore timings for Word, WhatsApp Web, Chrome, Gmail, and VS Code (`resolveAppPasteTimings`), backed by an in-memory offline retry queue (`retry-queue.ts`).
- **GPU & Accessibility Comfort:** Hardware-accelerated WebGPU `<ShapeWaves />` + WebGL2 `<FogSphereOrb />` / Three.js orb with automatic 2D fallbacks and a **Low-power visuals** switch in Settings.
- **Private & Local-First Credentials:** Audio stays strictly in memory while recording/transcribing and is never saved to disk; history, custom styles, and settings live locally in SQLite (`flow.sqlite`); API keys stay encrypted inside OS Credential Manager (`safeStorage`).

---

## Samjhao Mode (`Alt+Q`)

> *(Demo GIF placeholder — select text anywhere on your desktop and press `Alt+Q` for instant plain-language explanations without losing window focus.)*

- **Non-Focusing Floating Overlay (`384px`):** Opens near your cursor via `Alt+Q` without stealing focus from VS Code, Chrome, Gmail, or PDFs; pauses its 60 s inactivity auto-hide on hover or while recording voice follow-ups, and drags smoothly from its subtle top handle.
- **Four Instant Explanation Modes:** Switch live between **Hinglish**, **Saral Hindi**, **Simple English**, and **Bachche ko samjhao** (`ELI5`) with a `50`-entry in-memory LRU cache.
- **Follow-Up By Voice Or Text:** Tap **Ask** on the floating card (or use the in-app **Samjhao** tab right below **Studio**) for multi-turn clarification.
- **Privacy & Clipboard Safety:** Selected text is never logged or persisted to SQLite, sensitive password apps (`1Password`, `Bitwarden`, `KeePass`) are automatically skipped, and your prior clipboard (including HTML and images) is restored in `finally`.

---

## Meeting Interpreter (Dual-Track Translation & Voice)

- **Three Clear Modes:** **Transcribe only** (dual-track captions + notes), **Interpret (captions)** (live translation into any supported language/script including Hinglish Roman, skipping redundant phrases already in your chosen language), and **Interpret + voice** (live captions + local headphone speech synthesis).
- **Zero-Echo Loopback & Headphone Advice:** On Windows 11 (`build >= 20348`) and Linux PipeWire, Vaani uses `loopback-capture` (`PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE`) to exclude Vaani's own audio playback from remote speech detection. Wearing **headphones** is still strongly recommended in **Interpret + voice** mode so speakers do not bleed into your microphone.
- **Strict Consent & RAM-Only Voice Privacy:** Voice cloning is **never** enabled by default. Choosing **Temporary AI voice** requires an explicit per-session consent confirmation, buffers only 10–15 s of clean speech in RAM using stateless inline requests (`POST /voices/clone/stream`, creating zero saved cloud voice IDs), zeroes every buffer immediately on Stop, Quit, or after 5 minutes paused, and displays `"Interpreted voice (AI)"` clearly during playback.
- **Tip for Zero Cloud Retention (Sarvam):** In your Sarvam Studio Dashboard under Organization/Workspace Data Retention settings, set log retention to **0 days** so STT/TTS audio is never stored for logging.
- **Nothing Saved Automatically:** Meeting audio and transcripts live strictly in RAM (`<= 30 s` audio ring buffer) and are wiped on **Discard** or app quit unless you explicitly click **Save Notes** or **Export (.md / PDF)**.

---

## Future Ideas

Planned out-of-scope enhancements for future versions of **Vaani**:

- **Selection Auto-Popup Toggle:** Optional floating trigger icon beside highlighted text (alongside the current explicit hotkey-only trigger).
- **Screenshot / Image OCR Explanations:** Capture and explain text inside images, charts, or scanned PDFs.
- **Browser Extension & Mobile Companion:** Native Chrome/Edge text-range inspection and mobile share-sheet integration.
- **Local / Offline LLM Explanations:** Bundled small open-weights runtime alongside BYOK cloud streaming.
- **Opt-In Samjhao History Vault:** Optional toggle to save past explanations locally alongside dictation history.
- **Windows UI Automation Direct Read:** Direct accessibility text-range extraction where supported to avoid synthetic clipboard reads altogether.

---

## Known Limitations

- **Unsigned Windows Binary (SmartScreen):** Releases are currently unsigned (`no code signing certificate`), triggering Windows SmartScreen warnings until an Authenticode certificate is configured.
- **Cloud API Keys Required (BYOK):** Live transcription and LLM cleanup currently require your own `SARVAM_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY` (no local offline Whisper runtime bundled yet).
- **Network Dependency During Live Processing:** While offline recordings queue automatically in memory for later retry, speech transcription requires network access when processing runs.
- **Windows x64 Verified Only:** macOS `.dmg` packaging configuration exists in [`apps/desktop/package.json`](apps/desktop/package.json), but macOS builds and Apple Input Monitoring permissions have not been tested on Apple hardware yet. On macOS, native PID-excluded system loopback (`loopback-capture`) is not supported and falls back to browser loopback capture.
- **Sarvam TTS Language Scope:** Live spoken voice output currently supports Indian languages and English (`en`, `hi`, `mr`, `ta`, `te`, `gu`, `bn`, `kn`, `ml`, `pa`, `od`); European/East Asian target languages stay in live interpreted caption mode automatically.
- **`Caps Lock` OS State Behavior:** Using `Caps Lock` as the push-to-talk hotkey does not yet suppress OS capitalization state toggling.
- **Legacy GPU Fallback:** Systems without WebGPU (`navigator.gpu`) automatically fall back to Vaani's built-in 2D canvas wave renderer and can enable **Low-power visuals** in Settings.

---

## Workspace Architecture

- [`packages/core`](packages/core) (`@flow/core`): Pure TypeScript domain engine — language registry, WAV encoder & silence chunker, hotkey state machine, dictionary replacements & learning, prompt builder, Sarvam/Groq/Gemini provider adapters & fallbacks, pipeline orchestrator, settings normalization (`ThemeMode`, `BackgroundStyle`, `FontStyle`, `OrbStyle`), and eval harness.
- [`apps/desktop`](apps/desktop) (`@flow/desktop`): Electron + React 19 + Tailwind CSS v4 desktop application — SQLite storage (`node:sqlite`), encrypted secret store, global hotkeys (`uiohook-napi`), active window inspection (`koffi` on Windows / AppleScript on macOS), clipboard-safe insertion, tray controls, main Studio window, and floating capsule window.
- [`scripts/eval`](scripts/eval): Automated 5-case multilingual accuracy, latency, and cost benchmark (`pnpm eval`).
- [`design`](design): Brand architecture and UI brief ([`DESIGN-BRIEF.md`](DESIGN-BRIEF.md)).
- [`docs/media`](docs/media): Verified walkthrough GIFs and high-resolution screenshots captured directly from the Electron desktop build.

---

## Quick Start (Development)

### Prerequisites

- **Node.js** `22+` (verified on `v24.18.1`)
- **pnpm** `10+`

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
pnpm lint        # ESLint across all workspace packages
pnpm test        # Vitest unit & integration suite (core + desktop: 123 tests)
pnpm build       # Production tsc + electron-vite build
pnpm eval        # Run local provider benchmark (uses real keys in .env if present)
```

---

## Packaging a Windows Installer (`.exe`)

Packaged builds automatically exclude `.env`, `design/`, `tests/`, and `scripts/`, and never auto-load a `.env` file (`!app.isPackaged`).

```bash
# Build native NSIS Windows installer inside apps/desktop/release/
pnpm package:win
```

Output installer: `apps/desktop/release/Vaani-Setup-0.3.0-x64.exe`

**Sharing with testers / friends:**
1. Send `Vaani-Setup-0.3.0-x64.exe` (and mention the SmartScreen *More info -> Run anyway* prompt since it is unsigned).
2. Share a test `.env` file privately (or have testers use their own Sarvam/Groq/Gemini keys).
3. In Vaani (**Onboarding** or **Settings -> Privacy and startup**), click **Import .env keys** and select the `.env` file. Vaani encrypts keys straight into Windows Credential Manager / OS Keychain.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Right Alt` / `Any Alt` *(configurable)* | Hold to speak or tap to toggle listening |
| `Alt+Q` *(configurable)* | Open Samjhao Mode to explain currently selected text |
| `Alt+M` *(configurable, during active meeting)* | Mark latest live meeting phrase as Important |
| `Esc` *(while Samjhao card is open)* | Dismiss the floating Samjhao overlay |
| `Ctrl+Alt+Z` *(Win)* / `Cmd+Alt+Z` *(Mac)* | Undo the most recent auto-pasted dictation |
| `Ctrl+B` / `Cmd+B` | Expand or collapse the vertical Arc navigation sidebar |

---

## Provider Evaluation Snapshot

Results from [`scripts/eval/last-report.md`](scripts/eval/last-report.md) across the 5 built-in multilingual prompts (`Hindi->English`, `English filler removal`, `Tamil->Hinglish`, `Marathi->English`, `Hinglish cleanup`):

| Route | Runs OK | Avg Similarity | Avg Latency | Est. Cost / 100 Clips |
| --- | ---: | ---: | ---: | ---: |
| Route A (`Sarvam` STT + `Gemini 3.5 Flash-Lite`) | 5/5 | 87% | 3317 ms | $0.0118 (~Rs.1.00) |
| Route A/B Hybrid (`Sarvam` STT + `Groq Qwen`) | 5/5 | 61% | 481 ms | $0.0269 (~Rs.2.28) |
| Route B (`Groq Whisper` + `Groq Qwen`) | 5/5 | 62% | 331 ms | $0.0269 (~Rs.2.28) |

---

## Attributions

All UI, animation, 3D, font, and desktop system dependencies alongside their verified licenses are tracked in [`CREDITS.md`](CREDITS.md).

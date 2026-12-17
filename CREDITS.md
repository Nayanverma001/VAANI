# Third-Party Libraries & Credits

This file tracks every UI, animation, 3D, font, and desktop runtime library used in this project along with its license.

## UI, Styling & Primitives
- **React & React DOM** (`19.3.1`) — MIT License
- **Tailwind CSS & @tailwindcss/vite** (`4.3.5`) — MIT License
- **shadcn/ui** (registry primitives, initialized with `new-york` / `stone` config) — MIT License
- **React Bits** ([`DavidHDev/react-bits`](https://github.com/DavidHDev/react-bits)) — MIT + Commons Clause License Condition v1.0 *(integrated `ShapeWaves`, `SoftAurora`, `Lightfall`, `Galaxy`, `GradientASCII`, `Orb`, `SpecularButton`, `CountUp`, `SquishSwitch`, `RubberSegment`, `StatusMark`, and `WarmTooltip` WebGPU/WebGL2/Motion components, customized with Vaani design tokens)*
- **vgpu** (`^0.3.1`) — MIT License *(WebGPU runtime backing React Bits `ShapeWaves`)*
- **unslop** ([`heydamir/unslop`](https://github.com/heydamir/unslop) by Damir Sokolovsky / `@heydamir`) — CC-BY-4.0 *(editorial craft system, spacing/typography tokens, and anti-slop review passes)*
- **radix-ui** (`1.8.4`) — MIT License
- **lucide-react** (`1.89.0`) — ISC License
- **class-variance-authority** (`0.7.1`) — Apache-2.0 License
- **clsx** (`2.1.1`) — MIT License
- **tailwind-merge** (`3.7.3`) — MIT License

## Animation & 3D
- **motion** (`15.0.2`) — MIT License *(primary UI motion & spring physics library)*
- **three** (`0.187.0`) — MIT License *(WebGL engine for hero 3D Voice Orb)*
- **@react-three/fiber** (`9.8.2`) — MIT License *(React 19 Three.js renderer)*
- **@react-three/drei** (`10.7.9`) — MIT License *(3D helpers, distort materials & lighting)*
- **animejs** (`5.0.1`) — MIT License *(used strictly for SVG logo draw-on & stagger sequences)*

## Typography (Self-Hosted Offline via Fontsource & Bundled Fonts)
- **Eleven Twenty (`11.20.ttf`)** — Fenotypefaces (2002) *(Custom user-supplied display font for headings, Vaani wordmark, and hero wave cutout)*
- **Jim Nightshade (`JimNightshade-Regular.ttf`)** — SIL Open Font License 1.1 *(Brian J. Bonislawsky / Astigmatic — user-supplied calligraphic display preset)*
- **Edu VIC WA NT Hand (`EduVICWANTHand-*.ttf`)** — SIL Open Font License 1.1 *(The VIC WA NT School Hand Australia Project Authors — user-supplied cursive handwriting preset)*
- **Story Script (`StoryScript-Regular.ttf`)** — SIL Open Font License 1.1 *(The Story Script Project Authors — user-supplied expressive script preset)*
- **@fontsource/lobster** (`5.3.1`) — SIL Open Font License 1.1 *(Secondary/small UI copy, labels, dropdowns & subtitles)*
- **@fontsource/bricolage-grotesque** (`5.3.1`) — SIL Open Font License 1.1 *(Display fallback & Studio Sans headings)*
- **@fontsource/instrument-sans** (`5.3.1`) — SIL Open Font License 1.1 *(UI & body typography)*
- **@fontsource/playfair-display** (`5.3.1`) — SIL Open Font License 1.1 *(Editorial serif theme font preset)*
- **@fontsource/space-grotesk** (`5.3.1`) — SIL Open Font License 1.1 *(Technical futuristic UI & headings font preset)*
- **@fontsource/syne** (`5.3.1`) — SIL Open Font License 1.1 *(Architectural expressive display font preset)*
- **@fontsource/noto-sans-devanagari** (`5.3.2`) — SIL Open Font License 1.1 *(Hindi & Marathi script rendering)*
- **@fontsource/noto-sans-tamil** (`5.3.1`) — SIL Open Font License 1.1 *(Tamil script rendering)*
- **@fontsource/jetbrains-mono** (`5.3.1`) — SIL Open Font License 1.1 *(Hotkeys & timing figures)*

## Desktop & System Integration
- **Electron** (`45.6.1`) — MIT License
- **electron-builder** (`26.18.0`) — MIT License *(Windows NSIS `.exe` & macOS `.dmg` desktop packaging)*
- **uiohook-napi** (`1.5.5`) — MIT License *(global hotkey capture & paste key taps)*
- **koffi** (`3.5.0`) — MIT License *(fast Win32 foreground app detection)*
- **loopback-capture** (`5.0.0`, by Matin Tat / `WerdoxDev/loopback-capture`) — MIT License *(Rust N-API Windows WASAPI build `20348+` & Linux PipeWire system audio loopback with PID-tree exclusion)*

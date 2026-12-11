# DESIGN BRIEF: make the app feel crafted, alive, and not AI-generated

Save reference screenshots in `/design/refs/` with a short `refs.md` explaining what you like in each one (for example "Raycast: the speed and tight spacing", "Apple Siri orb: the living glow"). Read all of this BEFORE touching any UI code.

---

## Tools and Libraries Policy

### UI / animation stack (install into the project, restyle with MY tokens)
- **Base UI primitives:** `shadcn/ui` as base. **Watermelon UI** and **React Bits** for animated components (use their shadcn registry install commands or MCP if available).
- **ONE main animation library:** `motion` (Framer Motion).
- **3D:** `three` + `@react-three/fiber` + `@react-three/drei`.
- **Logo animation:** `animejs` (`anime.js`) ONLY for SVG logo draw-on and stagger sequences. Do **NOT** add GSAP or any other animation library.
- **Charts:** `echarts` ONLY if a usage-stats chart is explicitly requested later; import the tree-shaken core build, never the full bundle.
- **Attribution & licensing:** Keep `CREDITS.md` updated with every library/font/asset used and its exact license.

### Workflow tools
- Use **CodeRabbit** for code review after each finished screen.
- Do **NOT** run any autonomous loop (Ralph-style) unless explicitly asked; if asked, work only on a separate git branch and only for tasks that have tests.
- Do **NOT** install other AI coding agents (no Roo Code).

---

## 1. Product feel
The app is a **living voice instrument**, not a settings form. The hero of the app is a 3D voice orb that reacts to my microphone. Everything else is calm, spacious, and quiet around it. Current problem: the UI is a developer settings dump with labels like "Step 3", "Route A/B", and "saved to SQLite". Remove all developer wording from user-facing screens.

## 2. Brand identity (do this first)
- The working name "Flow" collides with an existing product. Propose 5 original names (short, easy to say in Hindi and English; ideas to start from: Vaani, Swar, Boli, Sutra, Awaaz). I will pick one and check availability myself.
- Create 3 logo concepts as clean **SVG** vectors: a mark that blends a sound wave with a speech shape and hints at two scripts (for example a Devanagari glyph and a Latin letter). Provide light and dark versions and a monochrome tray icon.
- Create an animated version of the chosen logo for the splash/onboarding screen (draw-on stroke, then a soft pulse).

## 3. Art direction (a starting point, propose alternatives)
- Dark-first, warm "obsidian" look with ONE confident accent. Avoid the default purple/blue gradient look.
- Suggested tokens (adjust after showing me options):
  - `--bg: #0C0A09`, `--surface: #161311`, `--surface-2: #1F1A17`, `--text: #F3EDE4`, `--muted: #A39A8E`
  - `--accent: saffron/amber`, `--accent-2: deep teal` (used only for the "listening" state)
  - Light theme: warm paper (`#F6F1E8` background), same accent.
- Typography: a characterful display font for headings (for example Clash Display or Satoshi from Fontshare) plus a clean body font. Must also render Devanagari and Tamil beautifully (use Noto Sans Devanagari / Noto Sans Tamil or similar as fallbacks). Do NOT default to Inter, Roboto, Arial, or system fonts. Verify each font's license before using.
- Spacing on an 8px grid, big radii only where they help, subtle noise/grain texture on large surfaces, soft shadows, 1px hairline borders at low opacity.
- Icons: one consistent set (Lucide or Phosphor), no emoji as icons.

## 4. Anti-AI-look rules (hard constraints)
- No purple/blue gradient backgrounds, no floating glass cards stacked everywhere, no glowing everything.
- No card-inside-card layouts, no three-column "feature grid with icons on top", no excessive pills.
- No centered "hero with gradient text" pattern. No generic stock illustrations.
- Every screen must have one clear focal point and generous empty space.
- After building each screen, take a screenshot, critique it against this list, and fix before showing me.

## 5. Layout
- **Home:** the 3D voice orb in the center, hotkey hint below it ("Hold Right Alt and speak"), then a single compact row: `Speak in: Auto  ->  Type in: [Language v]  [Native | Roman]`. Style and correction level appear as small segmented controls. A "try it here" box at the bottom. No long forms.
- **Navigation:** slim left icon rail (Home, History, Dictionary, Settings) with tooltips and a subtle dock-style hover magnification.
- **Settings:** a slide-over panel or separate page. NO API key fields anywhere in the UI. Keys come from a `.env` file read only in the main process (later, from a backend).
- **History:** side-by-side original and final text, editable inline, "Add to dictionary" action.
- **Onboarding:** animated logo, permission steps with friendly copy, then "say your first sentence" with a celebratory orb burst.

## 6. The 3D voice orb (hero feature)
- Tech: `three`, `@react-three/fiber`, `@react-three/drei`. Use a sphere with a distortion/noise shader (drei has distort-style materials) driven by live microphone amplitude. Add environment lighting so materials do not look flat.
- States:
  - **Idle:** slow breathing, gentle float.
  - **Listening:** expands and ripples with my voice level, teal tint.
  - **Processing:** swirling/rotating, accent color, particles orbiting.
  - **Done:** soft pulse, then settles.
  - **Error:** brief dim and small shake, with a short friendly message.
- Mouse parallax tilt on hover.
- **Performance rules (critical):** this is a desktop app that must never lag dictation. Cap at 60 fps, drop to 30 fps when unfocused, pause rendering when the window is hidden or minimized, limit device pixel ratio to 1.5, use adaptive DPR/performance helpers from drei, and add a "Low-power visuals" setting that swaps the orb for a lightweight 2D animation. Test on an integrated GPU.
- The floating dictation pill stays lightweight (2D canvas/CSS waveform, optionally a tiny orb). Do NOT run a full 3D scene in the always-on pill.

## 7. Motion system
- Use `motion` (Framer Motion) with spring physics for all UI transitions; define 3 shared spring presets (snappy, smooth, bouncy) as tokens.
- Page transitions with shared-element feel, staggered list reveals, magnetic buttons, 3D tilt on cards (only where it adds value), spotlight/hover glow on interactive surfaces.
- Micro-interactions on every toggle, chip, and button. Skeleton loaders instead of spinners.
- Respect `prefers-reduced-motion` everywhere.
- Optional: Rive for the animated logo and state-driven mascot-style feedback (it supports state machines that respond to inputs); use simple Lottie only for small loaders. Avoid heavy Spline embeds in the desktop app.

## 8. Component and effect sources (copy-paste libraries, verify licenses)
- `shadcn/ui` as the base (buttons, dialogs, inputs).
- **Watermelon UI** and **React Bits** for animated components (installed via shadcn registry/CLI or checked licenses).
- Magic UI (MIT): marquee, animated beam, dock, border beam, text effects (verify license & avoid redundant animation libs).
- Aceternity UI: 3D card, spotlight, background beams, text reveal (check license page before shipping).
- 21st.dev community components (check licenses before using; otherwise use only as inspiration).
- pmndrs ecosystem docs for 3D: `react-three`, `@react-three/fiber`, and `@react-three/drei` on GitHub.
- Rules: use these as building blocks, then restyle with MY tokens so nothing looks like a stock template. Keep a `CREDITS.md` listing every library used and its license.

## 9. Process (follow this order)
1. Read this brief and my reference images in `/design/refs/`.
2. Propose 5 original brand names + 3 SVG logo concepts, and 3 distinct visual directions (short description + token set each) and wait for my pick.
3. Build the design system page (`/design` route): tokens, type scale, buttons, chips, cards, orb, motion presets.
4. Rebuild Home, then the pill, then History, Dictionary, Settings, Onboarding, one at a time. Screenshot and self-critique after each (plus CodeRabbit review), wait for my approval.
5. Performance pass: measure CPU/GPU use with the orb running and report numbers.

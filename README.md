# Flow — Speak Any Language, Type Any Language

A desktop voice-dictation and translation app: speak naturally in any language and have clean, formatted text typed right at your cursor in the language, script, and tone you choose.

## Workspace Structure

- `packages/core` (`@flow/core`): Pure TypeScript business logic (languages, provider contracts, prompts, dictionary, fallback pipeline). Zero UI or Electron dependencies.
- `apps/desktop` (`@flow/desktop`): Windows & macOS desktop app (scaffolded in Step 1, Electron + React UI added in Step 2).

## Prerequisites

- **Node.js** 22+ (tested on v24)
- **pnpm** (package manager for workspaces)

## Quick Start

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Copy the environment template if adding API keys locally
cp .env.example .env

# 3. Verify TypeScript types, lint rules, and tests
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

// Antigravity / VS Code terminals often set ELECTRON_RUN_AS_NODE=1,
// which forces Electron to run as plain Node instead of launching the desktop app.
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const require = createRequire(import.meta.url);
// Resolve via exported package.json so Node's package "exports" check allows finding the CLI bin
const electronViteDir = path.dirname(require.resolve("electron-vite/package.json"));
const electronViteBin = path.join(electronViteDir, "bin", "electron-vite.js");
const args = process.argv.slice(2);

const child = spawn(process.execPath, [electronViteBin, ...args], {
  stdio: "inherit",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

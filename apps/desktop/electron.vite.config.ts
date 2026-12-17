import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "electron-vite";

export default defineConfig({
  main: {
    resolve: {
      // Resolve @flow/core from source during bundling so workspace edits are always fresh
      conditions: ["development"],
    },
    build: {
      // Keep third-party Node packages external, but bundle @flow/core directly into main
      externalizeDeps: {
        exclude: ["@flow/core"],
      },
    },
  },
  preload: {
    resolve: {
      conditions: ["development"],
    },
    build: {
      // Sandboxed preload scripts require a self-contained CommonJS file
      isolatedEntries: true,
      externalizeDeps: false,
      rollupOptions: {
        output: {
          format: "cjs",
          entryFileNames: "[name].cjs",
        },
      },
    },
  },
  renderer: {
    resolve: {
      conditions: ["development"],
      alias: {
        "@renderer": resolve("src/renderer/src"),
        "@": resolve("src/renderer/src"),
      },
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve("src/renderer/index.html"),
          pill: resolve("src/renderer/pill.html"),
          samjhao: resolve("src/renderer/samjhao.html"),
          meetingOverlay: resolve("src/renderer/meeting-overlay.html"),
        },
      },
    },
    plugins: [react(), tailwindcss()],
  },
});

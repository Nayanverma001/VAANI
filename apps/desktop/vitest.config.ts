import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Use source files for internal workspace packages during tests so edits take effect immediately
    conditions: ["development"],
  },
});

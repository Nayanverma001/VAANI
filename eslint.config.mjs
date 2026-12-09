import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // Ignore compiled output and downloaded dependencies
  {
    ignores: ["**/dist/**", "**/out/**", "**/build/**", "**/release/**", "**/node_modules/**"],
  },
  // Apply standard JavaScript and strict TypeScript safety checks
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.node,
      },
    },
    rules: {
      // Allow variables starting with "_" when intentionally unused (e.g. function parameters)
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
      // Prevent accidental "any" types so TypeScript catches bugs early
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  // Enable browser globals (window, document, etc.) inside the React desktop UI
  {
    files: ["apps/desktop/src/renderer/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  }
);

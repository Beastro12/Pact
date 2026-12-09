import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "dist-spike/**", "dist-push/**", "**/node_modules/**", "site/**", ".claude/**", "node_modules/**", "test-results/**", "playwright-report/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ["public/**/*.js"],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  {
    files: ["*.config.{js,ts}", "worker/**/*.{ts,mjs}", "scripts/**/*.{js,mjs}", "tests/**/*.ts"],
    languageOptions: { globals: { ...globals.node } },
  },
);

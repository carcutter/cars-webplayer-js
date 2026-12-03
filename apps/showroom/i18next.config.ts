import { defineConfig } from "i18next-cli";

/**
 * Extracts the English of every `t(key, "English")` call into
 * `src/locales/en.json`, the catalogue uploaded to Localizator
 * (`pnpm i18n:push`). The other languages come back from it
 * (`pnpm i18n:pull`) and are never written here, hence `locales: ["en"]`.
 *
 * `--sync-primary` (in the scripts) also rewrites the English of an existing
 * key, which would otherwise keep its old text. The file is a tree of keys
 * under ".", as Localizator stores them; one namespace, as in `src/i18n`.
 */
export default defineConfig({
  locales: ["en"],
  extract: {
    input: ["src/**/*.{ts,tsx}", "!src/vite-env.d.ts"],
    output: "src/locales/{{language}}.json",
    defaultNS: false,
    nsSeparator: false,
    pluralSeparator: "_",
    sort: true,
    indentation: 2,
    primaryLanguage: "en",
    removeUnusedKeys: true,
    extractFromComments: false,
  },
});

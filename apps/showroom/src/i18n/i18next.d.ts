import type en from "../locales/en.json";

/**
 * Types every `t()` key against the English catalogue, generated from the code
 * by `pnpm i18n:extract`: a new `t()` call type-checks once it has run
 */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
    keySeparator: ".";
    returnNull: false;
    returnEmptyString: false;
    // Key checking even when a call gives its English default, as all do
    strictKeyChecks: true;
  }
}

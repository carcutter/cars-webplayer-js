import i18n from "i18next";
import resourcesToBackend from "i18next-resources-to-backend";
import { initReactI18next } from "react-i18next";

import en from "../locales/en.json";

import {
  DEFAULT_LANGUAGE,
  loadCatalogue,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from "./languages";

/**
 * The one i18next instance.
 *
 * English, the fallback, is bundled: fetching it would delay the first paint
 * for most readers. The other languages are loaded when picked; every `t()`
 * carries its English default, so nothing suspends meanwhile (an early render
 * shows English, then re-renders).
 */
void i18n
  .use(resourcesToBackend(loadCatalogue))
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    // Else i18next takes the bundled store as complete and never loads the rest
    partialBundledLanguages: true,
    // The reader's, from their browser: there is no account to read it from,
    // and a language in the URL would follow a shared link to its recipient
    lng: resolveLanguage(),
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    // A regional catalogue (pt-BR) is picked by `resolveLanguage` itself
    load: "currentOnly",
    // One namespace, keys nested under "." as Localizator stores them
    nsSeparator: false,
    // An empty translation falls back to English rather than showing nothing
    returnEmptyString: false,
    interpolation: {
      // React escapes already
      escapeValue: false,
    },
    react: { useSuspense: false },
  });

i18n.on("languageChanged", language => {
  document.documentElement.lang = language;
});

// The reader changed their browser's languages
window.addEventListener("languagechange", () => {
  void i18n.changeLanguage(resolveLanguage());
});

export default i18n;

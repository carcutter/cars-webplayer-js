/**
 * The non-English catalogues, one lazy chunk each. English is bundled (see
 * `./i18n.ts`), so it is left out here or it would also be emitted as a chunk
 * nobody fetches.
 *
 * The languages are the catalogues there are: `pnpm i18n:pull` writes one file
 * per language of the Localizator project, and the next build offers it, with
 * no list to keep in step.
 */
export const catalogues = import.meta.glob<{
  default: Record<string, unknown>;
}>(["../locales/*.json", "!../locales/en.json"]);

const languageOfPath = (path: string) =>
  path.replace(/^.*\/([^/]+)\.json$/, "$1");

export const DEFAULT_LANGUAGE = "en";

export const SUPPORTED_LANGUAGES: readonly string[] = [
  DEFAULT_LANGUAGE,
  ...Object.keys(catalogues).map(languageOfPath).sort(),
];

export const loadCatalogue = (language: string) => {
  const load = catalogues[`../locales/${language}.json`];

  // `supportedLngs` refuses anything else: a guard rail, not a path taken
  return load ? load().then(module => module.default) : Promise.resolve({});
};

/** `pt_BR`, `PT-br` → `pt-br`: browser tags and catalogue names compared alike */
const normalizeTag = (value: string | null | undefined) =>
  value?.trim().replace(/_/g, "-").toLowerCase();

/**
 * A supported language from a tag, or `undefined` so the caller falls through
 * to its next source: the tag's own catalogue first (`pt-BR`, as Localizator
 * may name one), else its base language's (`de-AT`, `DE` → `de`)
 */
export const pickSupportedLanguage = (value: string | null | undefined) => {
  const tag = normalizeTag(value);

  if (!tag) {
    return undefined;
  }

  const base = tag.split("-")[0];

  return (
    SUPPORTED_LANGUAGES.find(language => normalizeTag(language) === tag) ??
    SUPPORTED_LANGUAGES.find(language => normalizeTag(language) === base)
  );
};

/** The first of the browser's preferred languages that the showroom has */
export const pickBrowserLanguage = () => {
  const candidates = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  for (const candidate of candidates) {
    const supported = pickSupportedLanguage(candidate);

    if (supported) {
      return supported;
    }
  }

  return undefined;
};

/** The reader's language: the first of their browser's that the showroom has */
export const resolveLanguage = () => pickBrowserLanguage() ?? DEFAULT_LANGUAGE;

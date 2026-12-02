import type { TFunction } from "i18next";

import type { WebPlayerProps } from "@car-cutter/react-webplayer";

export type ExtendBehavior = NonNullable<WebPlayerProps["extendBehavior"]>;
export type MediaLoadStrategy = NonNullable<
  WebPlayerProps["mediaLoadStrategy"]
>;

export type CategoryFilterOption = {
  label: string;
  value: string;
};

export type WebPlayerPropertyAttribute =
  | "auto-load-interior360"
  | "auto-load360"
  | "categories-filter"
  | "demo-spin"
  | "extend-behavior"
  | "force-top-nav"
  | "hide-categories-nav"
  | "infinite-carrousel"
  | "integration"
  | "media-load-strategy"
  | "permanent-gallery";

export const DEFAULT_AUTO_LOAD_360 = false satisfies NonNullable<
  WebPlayerProps["autoLoad360"]
>;
export const DEFAULT_AUTO_LOAD_INTERIOR_360 = false satisfies NonNullable<
  WebPlayerProps["autoLoadInterior360"]
>;
export const DEFAULT_CATEGORIES_FILTER = "*" satisfies NonNullable<
  WebPlayerProps["categoriesFilter"]
>;
export const DEFAULT_DEMO_SPIN = false satisfies NonNullable<
  WebPlayerProps["demoSpin"]
>;
export const DEFAULT_EXTEND_BEHAVIOR = "full_screen" satisfies ExtendBehavior;
export const EXTEND_BEHAVIOR_VALUES: readonly ExtendBehavior[] = [
  "full_screen",
  "event",
  "none",
];
export const DEFAULT_FORCE_TOP_NAV = false satisfies NonNullable<
  WebPlayerProps["forceTopNav"]
>;
export const DEFAULT_HIDE_CATEGORIES_NAV = false satisfies NonNullable<
  WebPlayerProps["hideCategoriesNav"]
>;
export const DEFAULT_INFINITE_CARROUSEL = false satisfies NonNullable<
  WebPlayerProps["infiniteCarrousel"]
>;
export const DEFAULT_INTEGRATION = false satisfies NonNullable<
  WebPlayerProps["integration"]
>;
export const DEFAULT_MEDIA_LOAD_STRATEGY =
  "quality" satisfies MediaLoadStrategy;
export const MEDIA_LOAD_STRATEGY_VALUES: readonly MediaLoadStrategy[] = [
  "quality",
  "balanced",
  "speed",
];
export const DEFAULT_PERMANENT_GALLERY = false satisfies NonNullable<
  WebPlayerProps["permanentGallery"]
>;

export const getPropertyLabels = (
  t: TFunction
): Record<WebPlayerPropertyAttribute, string> => ({
  "auto-load-interior360": t(
    "webPlayer.properties.autoLoadInterior360",
    "Auto load interior 360"
  ),
  "auto-load360": t("webPlayer.properties.autoLoad360", "Auto load 360"),
  "categories-filter": t(
    "webPlayer.properties.categoriesFilter",
    "Categories filter"
  ),
  "demo-spin": t("webPlayer.properties.demoSpin", "Demo spin"),
  "extend-behavior": t(
    "webPlayer.properties.extendBehavior",
    "Extend behavior"
  ),
  "force-top-nav": t("webPlayer.properties.forceTopNav", "Force top nav"),
  "hide-categories-nav": t(
    "webPlayer.properties.hideCategoriesNav",
    "Hide categories nav"
  ),
  "infinite-carrousel": t(
    "webPlayer.properties.infiniteCarrousel",
    "Infinite carrousel"
  ),
  integration: t("webPlayer.properties.integration", "Integration"),
  "media-load-strategy": t(
    "webPlayer.properties.mediaLoadStrategy",
    "Media load strategy"
  ),
  "permanent-gallery": t(
    "webPlayer.properties.permanentGallery",
    "Permanent gallery"
  ),
});

export const getExtendBehaviorOptions = (
  t: TFunction
): Array<{ label: string; value: ExtendBehavior }> => [
  {
    value: "full_screen",
    label: t("webPlayer.extendBehavior.fullScreen", "Full screen"),
  },
  { value: "event", label: t("webPlayer.extendBehavior.event", "Event") },
  { value: "none", label: t("webPlayer.extendBehavior.none", "None") },
];

export const getMediaLoadStrategyOptions = (
  t: TFunction
): Array<{ label: string; value: MediaLoadStrategy }> => [
  {
    value: "quality",
    label: t("webPlayer.mediaLoadStrategy.quality", "Quality"),
  },
  {
    value: "balanced",
    label: t("webPlayer.mediaLoadStrategy.balanced", "Balanced"),
  },
  { value: "speed", label: t("webPlayer.mediaLoadStrategy.speed", "Speed") },
];

/** The WebPlayer's docs, which the settings link to */
export const DOCS_BASE_URL =
  "https://carcutter.github.io/cars-webplayer-js/docs";

export const WEBPLAYER_PROPERTIES_DOCS_URL = `${DOCS_BASE_URL}/properties`;

const PROPERTY_HREF_OVERRIDES: Partial<
  Record<WebPlayerPropertyAttribute, string>
> = {
  "media-load-strategy": `${DOCS_BASE_URL}/optimization/`,
  // The docs' headings spell these differently from the attributes
  "infinite-carrousel": `${WEBPLAYER_PROPERTIES_DOCS_URL}#infinite-carousel`,
  "auto-load360": `${WEBPLAYER_PROPERTIES_DOCS_URL}#autoload-360`,
  "auto-load-interior360": `${WEBPLAYER_PROPERTIES_DOCS_URL}#autoload-interior-360`,
};

export const getWebPlayerPropertyHref = (
  attribute: WebPlayerPropertyAttribute
): string =>
  PROPERTY_HREF_OVERRIDES[attribute] ??
  `${WEBPLAYER_PROPERTIES_DOCS_URL}#${attribute}`;

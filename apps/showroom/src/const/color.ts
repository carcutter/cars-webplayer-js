import type { TFunction } from "i18next";

export const COLOR_LIST = [
  "blue",
  "black",
  "green",
  "gray",
  "yellow",
  // "orange",
] as const;

export type Color = (typeof COLOR_LIST)[number];

export const isColor = (color: string): color is Color =>
  COLOR_LIST.includes(color as Color);

const colorsInfos: Record<
  Color,
  { className: `ui-${string}`; hex: `#${string}` }
> = {
  blue: { className: "ui-blue", hex: "#0a84ff" },
  green: { className: "ui-green", hex: "#30b05a" },
  yellow: { className: "ui-yellow", hex: "#f3b200" },
  black: { className: "ui-black", hex: "#111827" },
  // orange: { className: "ui-orange" },
  gray: { className: "ui-gray", hex: "#6b7280" },
};

export const getColorLabels = (t: TFunction): Record<Color, string> => ({
  blue: t("customization.colors.blue", "Blue"),
  green: t("customization.colors.green", "Green"),
  yellow: t("customization.colors.yellow", "Yellow"),
  black: t("customization.colors.black", "Black"),
  gray: t("customization.colors.gray", "Gray"),
});

export const colorToClassName = (color: Color): `ui-${string}` =>
  colorsInfos[color].className;

export const colorToHex = (color: Color): `#${string}` =>
  colorsInfos[color].hex;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";
import sharp from "sharp";

/**
 * Docs screenshots: each one is taken in the light and the dark colour scheme
 * and written as `docs-out/screenshots/<name>-{light,dark}.webp`, with its size in
 * CSS px in `docs-out/screenshots.json`. cars-pages-js copies both into the
 * WebPlayer docs (its <Screenshot name="…"> component reads them).
 */
export const OUT = path.resolve(import.meta.dirname, "../docs-out");
const MANIFEST = path.join(OUT, "screenshots.json");

type Sizes = Record<string, { width: number; height: number }>;

const readManifest = (): Sizes => {
  try {
    return JSON.parse(readFileSync(MANIFEST, "utf8"));
  } catch {
    return {};
  }
};

/** The stage URL with player attributes; `vars` are its CSS variables. */
export function stageUrl(
  attributes: Record<string, string | number | boolean> = {},
  opts: { width?: number; vars?: Record<string, string> } = {}
) {
  const q = new URLSearchParams();
  if (opts.width) q.set("width", String(opts.width));
  if (opts.vars)
    q.set(
      "vars",
      Object.entries(opts.vars)
        .map(([k, v]) => `${k}:${v}`)
        .join(";")
    );
  for (const [k, v] of Object.entries(attributes)) q.set(k, String(v));
  return `/?${q}`;
}

/** Opens the stage and waits for the composition, its first images and fonts. */
export async function openStage(page: Page, url: string) {
  await page.goto(url);
  await page.locator("body[data-loaded]").waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}

/** Moves the pointer where it hovers nothing, so no control shows its hover state. */
export async function parkMouse(page: Page) {
  await page.mouse.move(2, 2);
  await page.waitForTimeout(300);
}

/** Screenshots the player (or the whole page) in both colour schemes. */
export async function shot(
  page: Page,
  name: string,
  {
    prepare,
    fullPage = false,
  }: { prepare?: () => Promise<void>; fullPage?: boolean } = {}
) {
  const sizes = readManifest();
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.waitForTimeout(250);
    if (prepare) await prepare();
    const target = page.locator("cc-webplayer");
    const png = fullPage
      ? await page.screenshot({ fullPage: true })
      : await target.screenshot();
    const file = path.join(OUT, "screenshots", `${name}-${colorScheme}.webp`);
    mkdirSync(path.dirname(file), { recursive: true });
    const image = sharp(png);
    const meta = await image.metadata();
    await image.webp({ quality: 82 }).toFile(file);
    sizes[name] = {
      width: Math.round(meta.width! / dpr),
      height: Math.round(meta.height! / dpr),
    };
  }
  const sorted = Object.fromEntries(
    Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b))
  );
  writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
}

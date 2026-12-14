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

/**
 * Opens the stage and waits for the composition, its first images and fonts.
 * Fails if an image did not load: the composition event reports the composition,
 * not its photos, and a shot of a broken photo must not reach the docs. The
 * player's shadow root is closed, so the check reads the network: any image
 * answered with an error, or failed, counts (a request the player cancelled doesn't).
 */
export async function openStage(page: Page, url: string) {
  const failed: string[] = [];
  page.on("response", response => {
    if (
      response.request().resourceType() === "image" &&
      response.status() >= 400
    ) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on("requestfailed", request => {
    const error = request.failure()?.errorText ?? "";
    if (request.resourceType() === "image" && !error.includes("ERR_ABORTED")) {
      failed.push(`${error} ${request.url()}`);
    }
  });
  await page.goto(url);
  await page.locator("body[data-loaded]").waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  if (failed.length) {
    throw new Error(
      `Images did not load, no shot taken:\n${failed.join("\n")}`
    );
  }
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
    // Animations off: the hotspots pulse forever, and a shot must not depend on when it was taken
    const png = fullPage
      ? await page.screenshot({ fullPage: true, animations: "disabled" })
      : await target.screenshot({ animations: "disabled" });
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

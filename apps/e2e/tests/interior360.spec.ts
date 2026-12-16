import type { Page } from "@playwright/test";

import { COMPOSITION_URL } from "@car-cutter/demo";

import { expect, pageUrl, test } from "./fixtures";

/**
 * Adds a player whose first category is the interior 360 of the demo
 * composition, followed by its other items, then plays the 360
 */
async function playInterior360(page: Page) {
  // The player's shadow root is closed: opened here to read its canvas
  await page.addInitScript(() => {
    const { attachShadow } = Element.prototype;
    Element.prototype.attachShadow = function (init) {
      return attachShadow.call(this, { ...init, mode: "open" });
    };
  });
  await page.goto(pageUrl("wc"));
  await page.evaluate(async compositionUrl => {
    const composition = await (await fetch(compositionUrl)).json();
    const items: { type: string }[] = composition.categories.flatMap(
      ({ items }: { items: { type: string }[] }) => items
    );
    composition.categories = [
      {
        id: "test",
        title: "Test",
        items: [
          items.find(({ type }) => type === "interior-360"),
          ...items.filter(({ type }) => type === "image").slice(0, 2),
        ],
      },
    ];
    const player = document.createElement("cc-webplayer");
    player.id = "interior-test";
    player.setAttribute(
      "composition-url",
      `data:application/json,${encodeURIComponent(JSON.stringify(composition))}`
    );
    player.setAttribute("monitoring", "false");
    player.style.display = "block";
    player.style.width = "640px";
    document.body.prepend(player);
  }, COMPOSITION_URL);

  const player = page.locator("#interior-test");
  await player.getByRole("button", { name: "Play interior 360 view" }).click();
  // Its gestures are the viewer's once the panorama is drawn
  await expect(player.locator("canvas")).toHaveCSS("touch-action", "none");
  return player;
}

/** The item shown, from the player's counter: "1/3" ("1", "/", "3" spans) */
const shownItem = (page: Page) =>
  page.evaluate(() => {
    const root = document.getElementById("interior-test")!.shadowRoot!;
    return [...root.querySelectorAll("div")]
      .map(element => element.textContent!.replace(/\s/g, ""))
      .find(text => /^\d+\/\d+$/.test(text));
  });

test.describe("An interior 360", () => {
  test("turns with a drag and zooms with the wheel, staying on its item", async ({
    page,
    consoleErrors,
  }) => {
    const player = await playInterior360(page);
    const canvas = player.locator("canvas");
    const box = (await canvas.boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const item = await shownItem(page);
    expect(item).toMatch(/^1\/\d+$/);
    const before = await canvas.screenshot();

    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x - 200, center.y, { steps: 10 });
    await page.mouse.up();
    // The inertia, then the view at rest
    await expect.poll(() => canvas.screenshot()).not.toEqual(before);
    await page.waitForTimeout(1500);
    const turned = await canvas.screenshot();
    expect(await shownItem(page)).toBe(item);

    // The counter is hidden while zoomed: shown again once zoomed out
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(1500);
    expect(await canvas.screenshot()).not.toEqual(turned);
    expect(await shownItem(page)).toBeUndefined();
    await page.mouse.wheel(0, 100);
    await expect.poll(() => shownItem(page)).toBe(item);

    expect(consoleErrors).toEqual([]);
  });
});

import type { Page } from "@playwright/test";

import { COMPOSITION_URL } from "@car-cutter/demo";

import { expect, pageUrl, test } from "./fixtures";

/** Compositions told apart by their only category: the folder's name */
const compositionUrl = (name: string) =>
  `https://compositions.test/${name}/composition_v3.json`;

type Demo = {
  categories: Array<{ id: string; title: string; items: unknown[] }>;
};

/** The demo composition, fetched once per test */
const getDemo = async (page: Page) =>
  (await (await page.request.get(COMPOSITION_URL)).json()) as Demo;

/** Serves `name` as the demo composition with a single category `name` */
const serveComposition = async (
  page: Page,
  demo: Demo,
  name: string,
  options: { before?: Promise<void>; status?: number; itemCount?: number } = {}
) => {
  // The demo's category of the most items: there are items to go through
  const category = demo.categories.reduce((most, category) =>
    category.items.length > most.items.length ? category : most
  );
  let fulfilled = () => {};
  const isFulfilled = new Promise<void>(resolve => {
    fulfilled = resolve;
  });

  await page.route(compositionUrl(name), async route => {
    await options.before;
    await (options.status
      ? route.fulfill({ status: options.status, body: "" })
      : route.fulfill({
          json: {
            ...demo,
            categories: [
              {
                ...category,
                id: name,
                title: name,
                items: category.items.slice(0, options.itemCount),
              },
            ],
          },
        }));
    fulfilled();
  });

  // In an object: an async function returning the promise would await it
  return { isFulfilled };
};

/** A player of `name` on the wc demo, its events kept in `window.events` */
const addPlayer = async (page: Page, name: string) => {
  await page.goto(pageUrl("wc"));
  await page.evaluate(url => {
    const player = document.createElement("cc-webplayer");
    player.id = "url-test";
    player.setAttribute("composition-url", url);
    player.setAttribute("monitoring", "false");
    player.style.display = "block";
    player.style.width = "640px";

    // Those of this player only, not of the demo page's own
    const events: string[] = [];
    (window as unknown as { events: string[] }).events = events;
    document.addEventListener("cc-webplayer:composition-loaded", event => {
      if (!event.composedPath().includes(player)) return;
      const { categories } = (
        event as CustomEvent<{ categories: Array<{ id: string }> }>
      ).detail;
      events.push(`loaded:${categories[0].id}`);
    });
    document.addEventListener("cc-webplayer:composition-loading", event => {
      if (!event.composedPath().includes(player)) return;
      // The composition's folder: compositions.test/<name>/composition_v3.json
      const url = (event as CustomEvent<string>).detail;
      events.push(`loading:${url.split("/").at(-2)}`);
    });
    // The indexes of the items shown, apart
    const items: number[] = [];
    (window as unknown as { items: number[] }).items = items;
    document.addEventListener("cc-webplayer:item-change", event => {
      if (!event.composedPath().includes(player)) return;
      items.push((event as CustomEvent<{ index: number }>).detail.index);
    });
    document.addEventListener("cc-webplayer:composition-load-error", event => {
      if (event.composedPath().includes(player)) events.push("error");
    });

    document.body.prepend(player);
  }, compositionUrl(name));
};

const setUrl = (page: Page, name: string) =>
  page.evaluate(url => {
    document.getElementById("url-test")?.setAttribute("composition-url", url);
  }, compositionUrl(name));

const lastItem = (page: Page) =>
  page.evaluate(() => (window as unknown as { items: number[] }).items.at(-1));

const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { events: string[] }).events);

/** Long enough for a dropped result to have been shown, had it been kept */
const SETTLE_MS = 1000;

test.describe("A composition URL changed", () => {
  for (const [name, status] of [
    ["answers late", undefined],
    ["fails late", 500],
  ] as const) {
    test(`while the previous one loads: shows the new one when the previous ${name}`, async ({
      page,
      consoleErrors,
    }) => {
      const demo = await getDemo(page);
      let answerOld = () => {};
      const oldAnswers = new Promise<void>(resolve => {
        answerOld = resolve;
      });
      const { isFulfilled: oldFulfilled } = await serveComposition(
        page,
        demo,
        "old",
        {
          before: oldAnswers,
          status,
        }
      );
      await serveComposition(page, demo, "new");

      const oldRequested = page.waitForRequest(compositionUrl("old"));
      await addPlayer(page, "old");
      await oldRequested;
      await setUrl(page, "new");
      await expect
        .poll(() => events(page))
        .toEqual(["loading:old", "loading:new", "loaded:new"]);

      answerOld();
      await oldFulfilled;
      await page.waitForTimeout(SETTLE_MS);

      expect(await events(page)).toEqual([
        "loading:old",
        "loading:new",
        "loaded:new",
      ]);
      // When it fails, the browser's own report of it: the case under test
      expect(
        status
          ? consoleErrors.filter(
              error => !error.includes(`status of ${status}`)
            )
          : consoleErrors
      ).toEqual([]);
    });
  }

  test("after the previous one loaded: emits each composition once", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    await serveComposition(page, demo, "first");
    await serveComposition(page, demo, "second");

    await addPlayer(page, "first");
    await expect
      .poll(() => events(page))
      .toEqual(["loading:first", "loaded:first"]);
    await setUrl(page, "second");
    await expect
      .poll(() => events(page))
      .toEqual([
        "loading:first",
        "loaded:first",
        "loading:second",
        "loaded:second",
      ]);
    await page.waitForTimeout(SETTLE_MS);

    expect(await events(page)).toEqual([
      "loading:first",
      "loaded:first",
      "loading:second",
      "loaded:second",
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test("back to one already loaded: emits it again, once", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    await serveComposition(page, demo, "first");
    await serveComposition(page, demo, "second");

    await addPlayer(page, "first");
    await expect
      .poll(() => events(page))
      .toEqual(["loading:first", "loaded:first"]);
    await setUrl(page, "second");
    await expect
      .poll(() => events(page))
      .toEqual([
        "loading:first",
        "loaded:first",
        "loading:second",
        "loaded:second",
      ]);
    // From the cache this time
    await setUrl(page, "first");
    await expect
      .poll(() => events(page))
      // No loading: shown at once, from the cache
      .toEqual([
        "loading:first",
        "loaded:first",
        "loading:second",
        "loaded:second",
        "loaded:first",
      ]);
    await page.waitForTimeout(SETTLE_MS);

    expect(await events(page)).toEqual([
      "loading:first",
      "loaded:first",
      "loading:second",
      "loaded:second",
      "loaded:first",
    ]);
    expect(consoleErrors).toEqual([]);
  });

  test("to a cached shorter one, from an item past its end: shows it", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    await serveComposition(page, demo, "short", { itemCount: 1 });
    await serveComposition(page, demo, "long");

    // "short" loaded first, so that it is in the cache
    await addPlayer(page, "short");
    await expect
      .poll(() => events(page))
      .toEqual(["loading:short", "loaded:short"]);
    await setUrl(page, "long");
    await expect.poll(() => events(page)).toContain("loaded:long");

    // To the 3rd item of "long", past the end of "short": the next arrow, at
    // the middle of the player's right edge
    await expect.poll(() => lastItem(page)).toBe(0);
    const box = await page.locator("#url-test").boundingBox();
    if (!box) throw new Error("No player");
    for (const index of [1, 2]) {
      await page.mouse.click(box.x + box.width - 24, box.y + box.height / 2);
      await expect.poll(() => lastItem(page)).toBe(index);
      // The carrousel's smooth scroll ends before the next click
      await page.waitForTimeout(600);
    }

    await setUrl(page, "short");
    await expect
      .poll(() => events(page))
      .toEqual([
        "loading:short",
        "loaded:short",
        "loading:long",
        "loaded:long",
        "loaded:short",
      ]);
    // Its first item shown
    await expect.poll(() => lastItem(page)).toBe(0);
    await page.waitForTimeout(SETTLE_MS);

    expect(consoleErrors).toEqual([]);
  });
});

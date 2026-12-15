import type { Page } from "@playwright/test";

import { COMPOSITION_URL } from "@car-cutter/demo";

import { expect, pageUrl, test } from "./fixtures";

/** Compositions told apart by their only category: the folder's name */
const compositionUrl = (name: string) =>
  `https://compositions.test/${name}/composition_v3.json`;

type Category = { id: string; title: string; items: unknown[] };

type Demo = { categories: Category[] };

/** The demo composition, fetched once per test */
const getDemo = async (page: Page) =>
  (await (await page.request.get(COMPOSITION_URL)).json()) as Demo;

/** The demo's category of the most items: there are items to go through */
const longestCategory = (demo: Demo) =>
  demo.categories.reduce((most, category) =>
    category.items.length > most.items.length ? category : most
  );

/**
 * Serves `name` as the demo composition with a single category `name`: the
 * items of its longest category, or `itemCount` of them from `from`
 */
const serveComposition = async (
  page: Page,
  demo: Demo,
  name: string,
  options: {
    before?: Promise<void>;
    status?: number;
    from?: number;
    itemCount?: number;
  } = {}
) => {
  const category = longestCategory(demo);
  const from = options.from ?? 0;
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
                items: category.items.slice(
                  from,
                  options.itemCount === undefined
                    ? undefined
                    : from + options.itemCount
                ),
              },
            ],
          },
        }));
    fulfilled();
  });

  // In an object: an async function returning the promise would await it
  return { isFulfilled };
};

/**
 * A player of `name` on the wc demo, its events kept in `window.events`, the
 * indexes of its items shown in `window.items`, its extend mode events in
 * `window.extendEvents`
 */
const addPlayer = async (
  page: Page,
  name: string,
  attributes: Record<string, string> = {}
) => {
  await page.goto(pageUrl("wc"));
  await page.evaluate(
    ({ url, attributes }) => {
      const player = document.createElement("cc-webplayer");
      player.id = "url-test";
      for (const [attribute, value] of Object.entries(attributes)) {
        player.setAttribute(attribute, value);
      }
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
      document.addEventListener(
        "cc-webplayer:composition-load-error",
        event => {
          if (event.composedPath().includes(player)) events.push("error");
        }
      );
      const items: number[] = [];
      (window as unknown as { items: number[] }).items = items;
      document.addEventListener("cc-webplayer:item-change", event => {
        if (!event.composedPath().includes(player)) return;
        items.push((event as CustomEvent<{ index: number }>).detail.index);
      });
      const extendEvents: string[] = [];
      (window as unknown as { extendEvents: string[] }).extendEvents =
        extendEvents;
      for (const type of ["on", "off"]) {
        document.addEventListener(`cc-webplayer:extend-mode-${type}`, event => {
          if (event.composedPath().includes(player)) extendEvents.push(type);
        });
      }

      document.body.prepend(player);
    },
    { url: compositionUrl(name), attributes }
  );
};

const setUrl = (page: Page, name: string) =>
  page.evaluate(url => {
    document.getElementById("url-test")?.setAttribute("composition-url", url);
  }, compositionUrl(name));

const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { events: string[] }).events);

const lastItem = (page: Page) =>
  page.evaluate(() => (window as unknown as { items: number[] }).items.at(-1));

const extendEvents = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { extendEvents: string[] }).extendEvents
  );

const playerBox = async (page: Page) => {
  const box = await page.locator("#url-test").boundingBox();
  if (!box) throw new Error("No player");
  return box;
};

/**
 * From the first item to `index`, with the next arrow: at the middle of the
 * player's right edge (its shadow root is closed, mouse clicks reach it)
 */
const goToItem = async (
  page: Page,
  index: number,
  box: { x: number; y: number; width: number; height: number }
) => {
  await expect.poll(() => lastItem(page)).toBe(0);
  for (let item = 1; item <= index; item++) {
    await page.mouse.click(box.x + box.width - 24, box.y + box.height / 2);
    await expect.poll(() => lastItem(page)).toBe(item);
    // The carrousel's smooth scroll ends before the next click
    await page.waitForTimeout(600);
  }
};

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

      // The old response received by the page (a failed one's body is never
      // read, so not "requestfinished"), then its handling given frames to
      // run, before the check
      const oldResponse = page.waitForResponse(compositionUrl("old"));
      answerOld();
      await oldFulfilled;
      await oldResponse;
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );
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
});

test.describe("The items changed", () => {
  test("to a cached shorter composition, from an item past its end: shows its first item", async ({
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
    // To the 3rd item of "long", past the end of "short"
    await goToItem(page, 2, await playerBox(page));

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
    await expect.poll(() => lastItem(page)).toBe(0);
    await page.waitForTimeout(SETTLE_MS);

    expect(await lastItem(page)).toBe(0);
    expect(consoleErrors).toEqual([]);
  });

  test("while scrolling to the next item: shows the first item of the new composition", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    // The last 4 items of "long", its 2nd one not among them
    await serveComposition(page, demo, "end", { from: 4, itemCount: 4 });
    await serveComposition(page, demo, "long");

    await addPlayer(page, "end");
    await expect.poll(() => events(page)).toContain("loaded:end");
    await setUrl(page, "long");
    await expect.poll(() => events(page)).toContain("loaded:long");
    await expect.poll(() => lastItem(page)).toBe(0);

    // The next arrow, then at once the cached composition: early in the
    // smooth scroll, while the first item is still the closest
    const box = await playerBox(page);
    await page.mouse.click(box.x + box.width - 24, box.y + box.height / 2);
    await setUrl(page, "end");
    await expect.poll(() => lastItem(page)).toBe(0);
    await page.waitForTimeout(SETTLE_MS);

    // The scroll towards the previous item, stopped: still the first one
    expect(await lastItem(page)).toBe(0);
    expect(consoleErrors).toEqual([]);
  });

  test("to a cached composition without the item shown: shows its first item, then goes on with the arrows", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    // The last 4 items of "long", its 3rd one not among them
    await serveComposition(page, demo, "end", { from: 4, itemCount: 4 });
    await serveComposition(page, demo, "long");

    await addPlayer(page, "end");
    await expect.poll(() => events(page)).toContain("loaded:end");
    await setUrl(page, "long");
    await expect.poll(() => events(page)).toContain("loaded:long");
    const box = await playerBox(page);
    await goToItem(page, 2, box);

    await setUrl(page, "end");
    await expect.poll(() => events(page)).toHaveLength(5);
    expect((await events(page)).at(-1)).toBe("loaded:end");
    // No command of the previous items left: the arrows go on
    await goToItem(page, 2, box);
    await page.waitForTimeout(SETTLE_MS);

    expect(await lastItem(page)).toBe(2);
    expect(consoleErrors).toEqual([]);
  });

  test("to a cached composition with the item shown: keeps showing it", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    // The items of "long" but the first one: its 3rd item is the 2nd
    await serveComposition(page, demo, "tail", { from: 1 });
    await serveComposition(page, demo, "long");

    await addPlayer(page, "tail");
    await expect.poll(() => events(page)).toContain("loaded:tail");
    await setUrl(page, "long");
    await expect.poll(() => events(page)).toContain("loaded:long");
    await goToItem(page, 2, await playerBox(page));

    await setUrl(page, "tail");
    await expect.poll(() => events(page)).toHaveLength(5);
    await expect.poll(() => lastItem(page)).toBe(1);
    await page.waitForTimeout(SETTLE_MS);

    expect(await lastItem(page)).toBe(1);
    expect(consoleErrors).toEqual([]);
  });

  for (const extendBehavior of ["extend", "full_screen"] as const) {
    test(`in the extend mode (${extendBehavior}): stays in it, without extend mode events`, async ({
      page,
      consoleErrors,
    }) => {
      const demo = await getDemo(page);
      await serveComposition(page, demo, "short", { itemCount: 1 });
      await serveComposition(page, demo, "long");

      await addPlayer(page, "short", { "extend-behavior": extendBehavior });
      await expect.poll(() => events(page)).toContain("loaded:short");
      await setUrl(page, "long");
      await expect.poll(() => events(page)).toContain("loaded:long");

      // The extend button, at the bottom right corner
      const box = await playerBox(page);
      await page.mouse.click(box.x + box.width - 24, box.y + box.height - 24);
      await expect.poll(() => extendEvents(page)).toEqual(["on"]);
      // Past the resize transition of the extend mode
      await page.waitForTimeout(SETTLE_MS);
      const viewport = page.viewportSize();
      if (!viewport) throw new Error("No viewport");
      // In full screen, the 4:3 media fits the viewport, at its center
      const width = Math.min(viewport.width, (viewport.height * 4) / 3);
      await goToItem(
        page,
        2,
        extendBehavior === "full_screen"
          ? {
              x: (viewport.width - width) / 2,
              y: 0,
              width,
              height: viewport.height,
            }
          : await playerBox(page)
      );

      await setUrl(page, "short");
      await expect.poll(() => lastItem(page)).toBe(0);
      await page.waitForTimeout(SETTLE_MS);
      expect(await extendEvents(page)).toEqual(["on"]);
      if (extendBehavior === "full_screen") {
        expect(await page.evaluate(() => document.fullscreenElement?.id)).toBe(
          "url-test"
        );
      }

      // Still in the extend mode: Escape leaves it
      await page.keyboard.press("Escape");
      await expect.poll(() => extendEvents(page)).toEqual(["on", "off"]);
      expect(consoleErrors).toEqual([]);
    });
  }

  test("by the categories filter: shows the first item, or the one shown if still there", async ({
    page,
    consoleErrors,
  }) => {
    const demo = await getDemo(page);
    const category = longestCategory(demo);
    // "many": the items of the longest category; "one": its 6th item alone
    await page.route(compositionUrl("filtered"), route =>
      route.fulfill({
        json: {
          ...demo,
          categories: [
            { ...category, id: "many", title: "many" },
            {
              ...category,
              id: "one",
              title: "one",
              items: category.items.slice(5, 6),
            },
          ],
        },
      })
    );
    const setFilter = (filter: string) =>
      page.evaluate(filter => {
        document
          .getElementById("url-test")
          ?.setAttribute("categories-filter", filter);
      }, filter);

    await addPlayer(page, "filtered", { "categories-filter": "many" });
    await expect.poll(() => events(page)).toContain("loaded:many");
    await goToItem(page, 2, await playerBox(page));

    // Past the end of "one"
    await setFilter("one");
    await expect.poll(() => lastItem(page)).toBe(0);
    // Its item, the 6th of "many"
    await setFilter("many");
    await expect.poll(() => lastItem(page)).toBe(5);
    await page.waitForTimeout(SETTLE_MS);

    expect(await lastItem(page)).toBe(5);
    expect(consoleErrors).toEqual([]);
  });
});

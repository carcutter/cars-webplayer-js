import { COMPOSITION_URL } from "@car-cutter/demo";

import { expect, pageUrl, test } from "./fixtures";

/** Two compositions, told apart by their only category */
const SLOW_URL = "https://compositions.test/slow/composition_v3.json";
const FAST_URL = "https://compositions.test/fast/composition_v3.json";

test.describe("A composition URL changed while the previous one loads", () => {
  test("shows the new composition, not the previous one that answers late", async ({
    page,
    consoleErrors,
  }) => {
    const demo = (await (await page.request.get(COMPOSITION_URL)).json()) as {
      categories: Array<{ id: string; title: string }>;
    };
    const withCategory = (id: string, title: string) => ({
      ...demo,
      categories: [{ ...demo.categories[0], id, title }],
    });

    let answerSlow = () => {};
    const slowAnswered = new Promise<void>(resolve => {
      answerSlow = resolve;
    });

    await page.route(SLOW_URL, async route => {
      // Answers once the fast one is shown: the late response of a stale URL
      await slowAnswered;
      await route.fulfill({ json: withCategory("slow", "Slow category") });
    });
    await page.route(FAST_URL, route =>
      route.fulfill({ json: withCategory("fast", "Fast category") })
    );

    await page.goto(pageUrl("wc"));
    await page.evaluate(
      ({ slowUrl, fastUrl }) => {
        const player = document.createElement("cc-webplayer");

        // The compositions this player loaded (not the demo page's own player)
        const loaded: string[] = [];
        (window as unknown as { loaded: string[] }).loaded = loaded;
        document.addEventListener("cc-webplayer:composition-loaded", event => {
          if (!event.composedPath().includes(player)) return;
          const { categories } = (
            event as CustomEvent<{
              categories: Array<{ id: string }>;
            }>
          ).detail;
          loaded.push(categories[0].id);
        });

        player.id = "url-test";
        player.setAttribute("composition-url", slowUrl);
        player.setAttribute("monitoring", "false");
        player.style.display = "block";
        player.style.width = "640px";
        document.body.prepend(player);

        // Changed before the first URL has answered
        setTimeout(() => player.setAttribute("composition-url", fastUrl), 100);
      },
      { slowUrl: SLOW_URL, fastUrl: FAST_URL }
    );

    const loaded = () =>
      page.evaluate(() => (window as unknown as { loaded: string[] }).loaded);

    await expect.poll(loaded).toEqual(["fast"]);

    answerSlow();
    // Time for the stale response to arrive and, wrongly, be shown
    await page.waitForTimeout(1000);

    expect(await loaded()).toEqual(["fast"]);
    expect(consoleErrors).toEqual([]);
  });
});

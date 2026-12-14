import { test } from "@playwright/test";

import { openStage, parkMouse, shot, stageUrl } from "./shot";

test.beforeEach(async ({ page }) => {
  await page.route("**://analytics.eu.car-cutter.com/**", route =>
    route.fulfill({ status: 204 })
  );
});

test("phone", async ({ page }) => {
  await openStage(
    page,
    stageUrl({ "categories-filter": "exterior|interior|detail|others" })
  );
  await shot(page, "player/mobile", { prepare: () => parkMouse(page) });
});

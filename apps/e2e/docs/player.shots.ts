import { test } from "@playwright/test";

import { openStage, parkMouse, shot, stageUrl } from "./shot";

// The demo composition opens on its interior 360; most shots start on the
// exterior photos instead, the first thing a listing shows.
const EXTERIOR_FIRST = "exterior|interior|detail|others";
const WIDTH = 960;

test.beforeEach(async ({ page }) => {
  // Nothing from the screenshots reaches the analytics service.
  await page.route("**://analytics.eu.car-cutter.com/**", route =>
    route.fulfill({ status: 204 })
  );
});

test("overview", async ({ page }) => {
  await openStage(
    page,
    stageUrl({ "categories-filter": EXTERIOR_FIRST }, { width: WIDTH })
  );
  await shot(page, "player/overview", { prepare: () => parkMouse(page) });
});

test("all categories", async ({ page }) => {
  await openStage(page, stageUrl({}, { width: WIDTH }));
  await shot(page, "player/interior-360", { prepare: () => parkMouse(page) });
});

test("exterior 360", async ({ page }) => {
  await openStage(
    page,
    stageUrl({ "categories-filter": "next360" }, { width: WIDTH })
  );
  await shot(page, "player/exterior-360", { prepare: () => parkMouse(page) });
});

test("permanent gallery", async ({ page }) => {
  await openStage(
    page,
    stageUrl(
      { "categories-filter": EXTERIOR_FIRST, "permanent-gallery": true },
      { width: WIDTH }
    )
  );
  await shot(page, "layout/permanent-gallery", {
    prepare: () => parkMouse(page),
  });
});

test("hide categories nav", async ({ page }) => {
  await openStage(
    page,
    stageUrl(
      { "categories-filter": EXTERIOR_FIRST, "hide-categories-nav": true },
      { width: WIDTH }
    )
  );
  await shot(page, "layout/hide-categories-nav", {
    prepare: () => parkMouse(page),
  });
});

test("integration", async ({ page }) => {
  await openStage(
    page,
    stageUrl(
      {
        "categories-filter": EXTERIOR_FIRST,
        integration: true,
        "max-items-shown": 1.5,
      },
      { width: WIDTH }
    )
  );
  await shot(page, "layout/integration", { prepare: () => parkMouse(page) });
});

test("brand colours", async ({ page }) => {
  await openStage(
    page,
    stageUrl(
      { "categories-filter": EXTERIOR_FIRST },
      {
        width: WIDTH,
        vars: {
          "--cc-webplayer-primary": "8 77% 47%",
          "--cc-webplayer-radius-ui": "0px",
        },
      }
    )
  );
  await shot(page, "styles/custom-theme", { prepare: () => parkMouse(page) });
});

test("autonation theme", async ({ page }) => {
  await openStage(
    page,
    stageUrl(
      { "categories-filter": EXTERIOR_FIRST, "theme-config": "autonation" },
      { width: WIDTH }
    )
  );
  await shot(page, "styles/theme-autonation", {
    prepare: () => parkMouse(page),
  });
});

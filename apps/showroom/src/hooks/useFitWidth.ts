import { useLayoutEffect, useState } from "react";

/** Below this, the page scrolls rather than the player shrinking further */
const MIN_WIDTH = 320;

/**
 * The width at which `content` fits in the window: in `area`'s width, and in
 * the window's height left by `area`'s siblings (a header, a footer), its media
 * keeping `aspectRatio` (width / height). What isn't media (titles, gallery
 * strip...) is measured, as the height of `content` beyond its media's.
 *
 * The height is the window's, not `area`'s: `area` may grow with its content
 * (a short window, where the width stops at {@link MIN_WIDTH} and the page
 * scrolls), and a height read from it would then keep the content large. It is
 * the small viewport's (`100svh`, the mobile toolbars shown), which stays put
 * while they collapse on scroll: `innerHeight` would then resize the player
 * under the reader's finger.
 */
export function useFitWidth(
  areaRef: React.RefObject<HTMLElement | null>,
  contentRef: React.RefObject<HTMLElement | null>,
  aspectRatio: number
): number | undefined {
  const [width, setWidth] = useState<number>();

  // Before the first paint: no frame drawn at full width, then shrunk
  useLayoutEffect(() => {
    const area = areaRef.current;
    const content = contentRef.current;
    const siblings = Array.from(area?.parentElement?.children ?? []).filter(
      sibling => sibling !== area
    );

    if (!area || !content) {
      return;
    }

    const viewportProbe = document.createElement("div");
    viewportProbe.setAttribute("aria-hidden", "true");
    // 100vh first: older browsers drop the svh declaration (and the probe
    // would measure 0)
    viewportProbe.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
    document.body.append(viewportProbe);

    const fit = () => {
      const areaStyle = getComputedStyle(area);
      const areaWidth =
        area.clientWidth -
        parseFloat(areaStyle.paddingLeft) -
        parseFloat(areaStyle.paddingRight);
      const areaHeight =
        viewportProbe.offsetHeight -
        siblings.reduce(
          (sum, sibling) => sum + (sibling as HTMLElement).offsetHeight,
          0
        ) -
        parseFloat(areaStyle.paddingTop) -
        parseFloat(areaStyle.paddingBottom);

      const { width: contentWidth, height: contentHeight } =
        content.getBoundingClientRect();
      const mediaHeight = contentWidth / aspectRatio;

      // The player extended out of the page (full screen) leaves the titles
      // alone, far shorter than its media: the width stays until it is back.
      // Far shorter, not just shorter: a ratio not known yet or off (a missed
      // load event) must not stop the fit for good
      if (contentHeight < mediaHeight / 2) {
        return;
      }

      const extraHeight = Math.max(0, contentHeight - mediaHeight);

      const nextWidth = Math.floor(
        Math.min(
          areaWidth,
          Math.max(MIN_WIDTH, (areaHeight - extraHeight) * aspectRatio)
        )
      );

      setWidth(prev =>
        prev !== undefined && Math.abs(prev - nextWidth) < 1 ? prev : nextWidth
      );
    };

    fit();

    const observer = new ResizeObserver(fit);
    observer.observe(area);
    observer.observe(content);
    siblings.forEach(sibling => observer.observe(sibling));
    // The window's height: the probe's
    observer.observe(viewportProbe);

    return () => {
      observer.disconnect();
      viewportProbe.remove();
    };
  }, [areaRef, contentRef, aspectRatio]);

  return width;
}

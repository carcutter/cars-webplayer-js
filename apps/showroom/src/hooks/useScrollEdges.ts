import { useEffect, useState } from "react";

/**
 * Whether `element` has content hidden above and below its scroll position,
 * kept up to date as it scrolls, resizes or its content changes
 */
export function useScrollEdges(ref: React.RefObject<HTMLElement | null>): {
  hiddenAbove: boolean;
  hiddenBelow: boolean;
} {
  const [edges, setEdges] = useState({
    hiddenAbove: false,
    hiddenBelow: false,
  });

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = element;
      // 1px of slack: fractional scroll positions never reach the very end
      const hiddenAbove = scrollTop > 1;
      const hiddenBelow = scrollTop + clientHeight < scrollHeight - 1;

      setEdges(prev =>
        prev.hiddenAbove === hiddenAbove && prev.hiddenBelow === hiddenBelow
          ? prev
          : { hiddenAbove, hiddenBelow }
      );
    };

    update();
    element.addEventListener("scroll", update, { passive: true });

    // The content's height changes too (a section shown, the categories loaded)
    const resizeObserver = new ResizeObserver(update);
    const observeChildren = () => {
      resizeObserver.observe(element);
      Array.from(element.children).forEach(child =>
        resizeObserver.observe(child)
      );
    };
    observeChildren();

    // A child added later (a section shown) is watched too
    const mutationObserver = new MutationObserver(() => {
      observeChildren();
      update();
    });
    mutationObserver.observe(element, { childList: true });

    return () => {
      element.removeEventListener("scroll", update);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [ref]);

  return edges;
}

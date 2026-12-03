import { useRef } from "react";

/** The attribute of the parts that drag the sheet (its handle, its header) */
export const SWIPE_HANDLE_ATTRIBUTE = "data-swipe-handle";

/** A drag longer than this share of the element's height dismisses it */
const DISMISS_SHARE = 1 / 3;
/** A flick faster than this (px/ms) dismisses it too, if it moved a bit */
const DISMISS_VELOCITY = 0.5;
const DISMISS_MIN_DISTANCE = 24;

/**
 * Pointer handlers that let an element be dragged down from its parts marked
 * {@link SWIPE_HANDLE_ATTRIBUTE}, while `enabled()` holds, and calls
 * `onDismiss` when released far or fast enough; else it springs back.
 *
 * It moves the element with the `translate` property, not `transform`, which
 * the enter and exit animations use: dismissed, the exit animation then plays
 * from where the finger left it.
 */
export function useSwipeDown<T extends HTMLElement>(
  onDismiss: (() => void) | undefined,
  enabled: () => boolean
) {
  const drag = useRef<{
    pointerId: number;
    startY: number;
    startTime: number;
  } | null>(null);
  const offset = useRef(0);

  const onPointerDown = (event: React.PointerEvent<T>) => {
    const target = event.target as Element;

    if (
      !onDismiss ||
      !enabled() ||
      event.button !== 0 ||
      !target.closest(`[${SWIPE_HANDLE_ATTRIBUTE}]`)
    ) {
      return;
    }

    drag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startTime: performance.now(),
    };
    offset.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.transition = "none";
  };

  const onPointerMove = (event: React.PointerEvent<T>) => {
    if (drag.current?.pointerId !== event.pointerId) {
      return;
    }

    // Down only: up, it stays where it is
    offset.current = Math.max(0, event.clientY - drag.current.startY);
    event.currentTarget.style.translate = `0 ${offset.current}px`;
  };

  const onPointerEnd = (event: React.PointerEvent<T>, isCancelled = false) => {
    if (drag.current?.pointerId !== event.pointerId) {
      return;
    }

    const element = event.currentTarget;
    const distance = offset.current;
    const velocity = distance / (performance.now() - drag.current.startTime);
    drag.current = null;

    // A gesture the browser took over (a system swipe, a call) springs back
    const dismisses =
      !isCancelled &&
      (distance > element.offsetHeight * DISMISS_SHARE ||
        (velocity > DISMISS_VELOCITY && distance > DISMISS_MIN_DISTANCE));

    if (dismisses) {
      onDismiss?.();
      return;
    }

    element.style.transition = "translate 200ms ease-out";
    element.style.translate = "";
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: (event: React.PointerEvent<T>) =>
      onPointerEnd(event, true),
  };
}

import type { Point } from "./camera";
import { keyIndex } from "./motion";

/** The legacy wheel events (mousewheel, DOMMouseScroll) */
export type LegacyWheelEvent = UIEvent & {
  wheelDeltaY?: number;
  wheelDelta?: number;
};

export type ControlsHandlers = {
  /** Whether the inputs are the viewer's (once its panorama is drawn) */
  isEnabled: () => boolean;
  onMouseDown: (point: Point) => void;
  onMouseMove: (point: Point) => void;
  onMouseUp: () => void;
  /** The touches on the canvas, after one went down */
  onTouchStart: (touches: Point[]) => void;
  onTouchMove: (touches: Point[]) => void;
  /** With the touches left, if any */
  onTouchEnd: (touches: Point[]) => void;
  onWheel: (event: LegacyWheelEvent) => void;
  onDoubleClick: (point: Point) => void;
  /** A key goes down or up: its index (see motion.ts) */
  onKey: (index: number, isDown: boolean) => void;
  /** Any key goes down */
  onKeyDown: () => void;
  onBlur: () => void;
};

/**
 * Listens to the inputs: the mouse (its moves on the
 * document), the touches, the legacy wheel events, the double click and the
 * keys of the focused canvas. Returns its removal.
 */
export function attachControls(
  canvas: HTMLElement,
  handlers: ControlsHandlers
): () => void {
  const position = ({
    clientX,
    clientY,
  }: {
    clientX: number;
    clientY: number;
  }) => {
    const bounds = canvas.getBoundingClientRect();
    return { x: clientX - bounds.left, y: clientY - bounds.top };
  };
  const touches = (event: TouchEvent) =>
    Array.from(event.targetTouches, position);

  // The carrousel doesn't slide over the panorama
  const keepFromPage = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const onMouseDown = (event: MouseEvent) => {
    // The other buttons open menus, whose mouseup doesn't come
    if (!handlers.isEnabled() || event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    handlers.onMouseDown(position(event));
    keepFromPage(event);
  };
  const onMouseMove = (event: MouseEvent) => {
    handlers.onMouseMove(position(event));
  };
  const onTouchStart = (event: TouchEvent) => {
    if (!handlers.isEnabled()) return;
    handlers.onTouchStart(touches(event));
    keepFromPage(event);
  };
  const onTouchMove = (event: TouchEvent) => {
    if (!handlers.isEnabled()) return;
    event.preventDefault();
    handlers.onTouchMove(touches(event));
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (!handlers.isEnabled()) return;
    handlers.onTouchEnd(touches(event));
    keepFromPage(event);
  };
  const onWheel = (event: Event) => {
    if (!handlers.isEnabled()) return;
    event.preventDefault();
    handlers.onWheel(event as LegacyWheelEvent);
  };
  const onDoubleClick = (event: MouseEvent) => {
    if (!handlers.isEnabled()) return;
    handlers.onDoubleClick(position(event));
  };
  const onKey = (event: KeyboardEvent) => {
    if (!handlers.isEnabled()) return;
    const isDown = event.type === "keydown";
    if (isDown) {
      handlers.onKeyDown();
    }
    const index = keyIndex(event.keyCode);
    if (index === undefined) return;
    event.preventDefault();
    handlers.onKey(index, isDown);
  };

  const listeners: [EventTarget, string, EventListener][] = [
    [canvas, "mousedown", onMouseDown as EventListener],
    [document, "mousemove", onMouseMove as EventListener],
    [document, "mouseup", handlers.onMouseUp],
    [document, "mouseleave", handlers.onMouseUp],
    [canvas, "touchstart", onTouchStart as EventListener],
    [canvas, "touchmove", onTouchMove as EventListener],
    [canvas, "touchend", onTouchEnd as EventListener],
    [canvas, "touchcancel", onTouchEnd as EventListener],
    [canvas, "mousewheel", onWheel],
    [canvas, "DOMMouseScroll", onWheel],
    [canvas, "dblclick", onDoubleClick as EventListener],
    [canvas, "keydown", onKey as EventListener],
    [canvas, "keyup", onKey as EventListener],
    [canvas, "blur", handlers.onBlur],
  ];
  listeners.forEach(([target, type, listener]) =>
    target.addEventListener(type, listener, { passive: false })
  );

  return () =>
    listeners.forEach(([target, type, listener]) =>
      target.removeEventListener(type, listener)
    );
}

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";

import { attachControls, type ControlsHandlers } from "./controls";

type Handlers = { [K in keyof ControlsHandlers]: Mock };

/** An event of the type, with the given properties (legacy ones included) */
const event = (type: string, properties: object = {}) => {
  const result = new Event(type, { bubbles: true, cancelable: true });
  Object.entries(properties).forEach(([key, value]) =>
    Object.defineProperty(result, key, { value })
  );
  return result;
};

const mouse = (type: string, x: number, y: number, button = 0) =>
  new MouseEvent(type, {
    clientX: x,
    clientY: y,
    button,
    bubbles: true,
    cancelable: true,
  });

const touch = (type: string, points: [number, number][]) =>
  event(type, {
    targetTouches: points.map(([clientX, clientY]) => ({ clientX, clientY })),
  });

const key = (type: string, keyCode: number) => event(type, { keyCode });

describe("attachControls", () => {
  let canvas: HTMLElement;
  let enabled: boolean;
  let handlers: Handlers;
  let detach: () => void;
  let outside: Mock;

  beforeEach(() => {
    canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    document.body.appendChild(canvas);
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 10,
      top: 20,
    } as DOMRect);
    enabled = true;
    handlers = {
      isEnabled: vi.fn(() => enabled),
      onMouseDown: vi.fn(),
      onMouseMove: vi.fn(),
      onMouseUp: vi.fn(),
      onTouchStart: vi.fn(),
      onTouchMove: vi.fn(),
      onTouchEnd: vi.fn(),
      onWheel: vi.fn(),
      onDoubleClick: vi.fn(),
      onKey: vi.fn(),
      onKeyDown: vi.fn(),
      onBlur: vi.fn(),
    };
    detach = attachControls(canvas, handlers);
    outside = vi.fn();
    document.body.addEventListener("mousedown", outside);
    document.body.addEventListener("touchstart", outside);
    document.body.addEventListener("touchend", outside);
  });

  afterEach(() => {
    detach();
    canvas.remove();
    document.body.removeEventListener("mousedown", outside);
    document.body.removeEventListener("touchstart", outside);
    document.body.removeEventListener("touchend", outside);
  });

  it("reports the mouse in the canvas, its moves and release on the page", () => {
    const down = mouse("mousedown", 110, 120);
    canvas.dispatchEvent(down);
    document.dispatchEvent(mouse("mousemove", 60, 70));
    document.dispatchEvent(mouse("mouseup", 60, 70));
    document.dispatchEvent(new Event("mouseleave"));

    expect(handlers.onMouseDown).toHaveBeenCalledWith({ x: 100, y: 100 });
    expect(handlers.onMouseMove).toHaveBeenCalledWith({ x: 50, y: 50 });
    expect(handlers.onMouseUp).toHaveBeenCalledTimes(2);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(canvas);
  });

  it("keeps the presses of the left button and the touches from the page", () => {
    const right = mouse("mousedown", 0, 0, 2);
    canvas.dispatchEvent(right);
    expect(handlers.onMouseDown).not.toHaveBeenCalled();
    expect(right.defaultPrevented).toBe(false);
    expect(outside).toHaveBeenCalledOnce();

    canvas.dispatchEvent(mouse("mousedown", 0, 0));
    canvas.dispatchEvent(touch("touchstart", [[0, 0]]));
    canvas.dispatchEvent(touch("touchend", []));
    expect(outside).toHaveBeenCalledOnce();
  });

  it("reports the touches in the canvas", () => {
    canvas.dispatchEvent(
      touch("touchstart", [
        [10, 20],
        [30, 40],
      ])
    );
    const move = touch("touchmove", [[20, 30]]);
    canvas.dispatchEvent(move);
    canvas.dispatchEvent(touch("touchend", [[40, 50]]));
    canvas.dispatchEvent(touch("touchcancel", []));

    expect(handlers.onTouchStart).toHaveBeenCalledWith([
      { x: 0, y: 0 },
      { x: 20, y: 20 },
    ]);
    expect(handlers.onTouchMove).toHaveBeenCalledWith([{ x: 10, y: 10 }]);
    expect(move.defaultPrevented).toBe(true);
    expect(handlers.onTouchEnd).toHaveBeenNthCalledWith(1, [{ x: 30, y: 30 }]);
    expect(handlers.onTouchEnd).toHaveBeenNthCalledWith(2, []);
  });

  it("reports the legacy wheel events, and the double clicks", () => {
    const wheel = event("mousewheel", { wheelDeltaY: 120 });
    canvas.dispatchEvent(wheel);
    canvas.dispatchEvent(event("DOMMouseScroll", { detail: 3 }));
    canvas.dispatchEvent(mouse("dblclick", 110, 120));

    expect(handlers.onWheel).toHaveBeenCalledTimes(2);
    expect(handlers.onWheel).toHaveBeenCalledWith(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(handlers.onDoubleClick).toHaveBeenCalledWith({ x: 100, y: 100 });
  });

  it("reports the keys it handles, any key going down", () => {
    const right = key("keydown", 39);
    canvas.dispatchEvent(right);
    canvas.dispatchEvent(key("keyup", 39));
    const enter = key("keydown", 13);
    canvas.dispatchEvent(enter);
    canvas.dispatchEvent(key("keyup", 13));
    canvas.dispatchEvent(new Event("blur"));

    expect(handlers.onKeyDown).toHaveBeenCalledTimes(2);
    expect(handlers.onKey.mock.calls).toEqual([
      [5, true],
      [5, false],
    ]);
    expect(right.defaultPrevented).toBe(true);
    expect(enter.defaultPrevented).toBe(false);
    expect(handlers.onBlur).toHaveBeenCalled();
  });

  it("leaves the inputs to the page until enabled", () => {
    enabled = false;
    canvas.dispatchEvent(mouse("mousedown", 0, 0));
    canvas.dispatchEvent(touch("touchstart", [[0, 0]]));
    canvas.dispatchEvent(touch("touchmove", [[0, 0]]));
    canvas.dispatchEvent(touch("touchend", []));
    canvas.dispatchEvent(event("mousewheel"));
    canvas.dispatchEvent(mouse("dblclick", 0, 0));
    canvas.dispatchEvent(key("keydown", 39));

    for (const name of [
      "onMouseDown",
      "onTouchStart",
      "onTouchMove",
      "onTouchEnd",
      "onWheel",
      "onDoubleClick",
      "onKeyDown",
      "onKey",
    ] as const) {
      expect(handlers[name]).not.toHaveBeenCalled();
    }
    expect(outside).toHaveBeenCalledTimes(3);
  });

  it("stops listening once detached", () => {
    detach();
    canvas.dispatchEvent(mouse("mousedown", 0, 0));
    document.dispatchEvent(mouse("mousemove", 0, 0));

    expect(handlers.onMouseDown).not.toHaveBeenCalled();
    expect(handlers.onMouseMove).not.toHaveBeenCalled();
  });
});

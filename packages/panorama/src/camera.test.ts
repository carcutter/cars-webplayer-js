import { describe, expect, it } from "vitest";

import {
  clamp,
  clampView,
  easeInOut,
  mouseDrag,
  pointDirection,
  touchDrag,
  verticalFov,
} from "./camera";

const limits = { minHfov: 50, maxHfov: 100 };

describe("clamp", () => {
  it("keeps the value within its bounds", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
  });
});

describe("verticalFov", () => {
  it("is the hfov in a square viewport", () => {
    expect(verticalFov(90, 1)).toBeCloseTo(90);
  });

  it("follows the rectilinear projection, not the ratio", () => {
    expect(verticalFov(90, 0.5)).toBeCloseTo(53.13, 2);
  });
});

describe("clampView", () => {
  it("turns the yaw back by a turn past 180°", () => {
    expect(clampView({ yaw: 190, pitch: 0, hfov: 90 }, limits).yaw).toBe(-170);
    expect(clampView({ yaw: -190, pitch: 0, hfov: 90 }, limits).yaw).toBe(170);
    expect(clampView({ yaw: 180, pitch: 0, hfov: 90 }, limits).yaw).toBe(180);
  });

  it("keeps the pitch up to the poles", () => {
    expect(clampView({ yaw: 0, pitch: 100, hfov: 90 }, limits).pitch).toBe(90);
    expect(clampView({ yaw: 0, pitch: -100, hfov: 90 }, limits).pitch).toBe(
      -90
    );
  });

  it("keeps the hfov within its limits", () => {
    expect(clampView({ yaw: 0, pitch: 0, hfov: 120 }, limits).hfov).toBe(100);
    expect(clampView({ yaw: 0, pitch: 0, hfov: 10 }, limits).hfov).toBe(50);
  });
});

describe("mouseDrag", () => {
  const press = { x: 400, y: 300, yaw: 10, pitch: 5 };

  it("turns the view by the angles of the pointer from the press", () => {
    const view = mouseDrag(press, { x: 600, y: 300 }, 800, 600, 100);
    // atan(0.5) = 26.57°, scaled by hfov / 90
    expect(view.yaw).toBeCloseTo(10 - 29.52, 2);
    expect(view.pitch).toBeCloseTo(5);

    const vfov = verticalFov(100, 0.75);
    expect(
      mouseDrag(press, { x: 400, y: 450 }, 800, 600, 100).pitch
    ).toBeCloseTo(5 + (26.565 * vfov) / 90, 2);
  });
});

describe("touchDrag", () => {
  it("turns the view by hfov / 360 degrees per pixel", () => {
    const view = touchDrag(
      { x: 100, y: 100, yaw: 0, pitch: 0 },
      { x: 64, y: 136 },
      100
    );
    expect(view.yaw).toBeCloseTo(10);
    expect(view.pitch).toBeCloseTo(10);
  });
});

describe("pointDirection", () => {
  const view = { yaw: 20, pitch: 10, hfov: 90 };

  it("is the view's direction at the center", () => {
    const direction = pointDirection(view, { x: 400, y: 300 }, 800, 600);
    expect(direction.yaw).toBeCloseTo(20);
    expect(direction.pitch).toBeCloseTo(10);
  });

  it("is the angle of the point, at the edge of the hfov", () => {
    const direction = pointDirection(
      { yaw: 0, pitch: 0, hfov: 90 },
      { x: 800, y: 300 },
      800,
      600
    );
    expect(direction.yaw).toBeCloseTo(45);
    expect(direction.pitch).toBeCloseTo(0);
  });

  it("keeps the yaw within [-180, 180]", () => {
    expect(
      pointDirection({ ...view, yaw: 170 }, { x: 800, y: 300 }, 800, 600).yaw
    ).toBeCloseTo(-144.56, 1);
    expect(
      pointDirection({ ...view, yaw: -170 }, { x: 0, y: 300 }, 800, 600).yaw
    ).toBeCloseTo(144.56, 1);
  });
});

describe("easeInOut", () => {
  it("eases from 0 to 1 through 0.5", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(0.25)).toBe(0.125);
    expect(easeInOut(0.5)).toBe(0.5);
    expect(easeInOut(1)).toBe(1);
  });
});

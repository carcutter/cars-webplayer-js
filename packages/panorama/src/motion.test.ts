import { describe, expect, it } from "vitest";

import {
  ANIMATION_DURATION,
  animateTo,
  createMotion,
  isMoving,
  keyIndex,
  type Motion,
  stepMotion,
  stopAnimation,
} from "./motion";

const limits = { minHfov: 50, maxHfov: 100 };

/** A step unit lasts 17 ms at a hfov of 100 */
const UNIT = 17;

const motion = (view = { yaw: 0, pitch: 0, hfov: 100 }) => createMotion(view);

/** Steps from 0, then after `elapsed` ms */
const step = (m: Motion, elapsed: number) => {
  m.prevTime = 0;
  stepMotion(m, elapsed, limits);
};

describe("keyIndex", () => {
  it("is the index of the key, if handled", () => {
    expect(keyIndex(39)).toBe(5);
    expect(keyIndex(68)).toBe(9);
    expect(keyIndex(13)).toBeUndefined();
  });
});

describe("isMoving", () => {
  it("is whether keys are held, moves animated or the view has speed", () => {
    const m = motion();
    expect(isMoving(m)).toBe(false);

    m.keys[3] = true;
    expect(isMoving(m)).toBe(true);
    m.keys[3] = false;

    animateTo(m, "hfov", 60, 0);
    expect(isMoving(m)).toBe(true);
    stopAnimation(m);
    expect(isMoving(m)).toBe(false);

    for (const axis of ["yaw", "pitch", "hfov"] as const) {
      m.speed[axis] = -0.02;
      expect(isMoving(m)).toBe(true);
      m.speed[axis] = 0.01;
      expect(isMoving(m)).toBe(false);
    }
  });
});

describe("animateTo", () => {
  it("turns the yaw the shortest way round", () => {
    const m = motion({ yaw: 170, pitch: 0, hfov: 100 });
    animateTo(m, "yaw", -170, 0);
    expect(m.animated.yaw).toMatchObject({ from: 170, to: 190 });

    m.view.yaw = -170;
    animateTo(m, "yaw", 170, 0);
    expect(m.animated.yaw).toMatchObject({ from: -170, to: -190 });
  });
});

describe("stepMotion", () => {
  it("doesn't move on its first step", () => {
    const m = motion();
    m.speed.yaw = 1;
    stepMotion(m, 1000, limits);

    expect(m.view.yaw).toBe(0);
    expect(m.prevTime).toBe(1000);
  });

  it("moves by inertia, slowing down", () => {
    const m = motion();
    m.speed.yaw = 1;
    m.speed.pitch = -1;
    step(m, UNIT);

    expect(m.view.yaw).toBeCloseTo(0.85);
    expect(m.view.pitch).toBeCloseTo(-0.85);
    // 0.8 of its speed and 0.2 of its move
    expect(m.speed.yaw).toBeCloseTo(0.97);
  });

  it("counts at most a step unit, whatever the pause", () => {
    const m = motion();
    m.speed.yaw = 1;
    step(m, 1000);

    expect(m.view.yaw).toBeCloseTo(0.85);
  });

  it("zooms by inertia within the limits", () => {
    const m = motion();
    m.speed.hfov = 5;
    step(m, UNIT);
    expect(m.view.hfov).toBe(100);

    m.speed.hfov = -5;
    step(m, UNIT);
    expect(m.view.hfov).toBeCloseTo(95.75);
  });

  it("caps the speed", () => {
    const m = motion();
    m.view.yaw = 0;
    animateTo(m, "pitch", 0, 0);
    m.speed.yaw = 100;
    step(m, UNIT);

    expect(m.speed.yaw).toBe(5);
  });

  it("animates the moves, eased, then stops them", () => {
    const m = motion();
    animateTo(m, "hfov", 60, 0);
    m.speed.hfov = -1;
    stepMotion(m, ANIMATION_DURATION / 2, limits);
    expect(m.view.hfov).toBe(80);

    stepMotion(m, ANIMATION_DURATION, limits);
    expect(m.view.hfov).toBe(60);
    expect(m.animated.hfov).toBeUndefined();
    expect(m.speed.hfov).toBe(0);
  });

  it("ends the moves reaching their end, either way, or going nowhere", () => {
    const m = motion();
    animateTo(m, "pitch", 10, 0);
    animateTo(m, "yaw", -10, 0);
    animateTo(m, "hfov", 100, 0);
    stepMotion(m, ANIMATION_DURATION, limits);

    expect(m.view).toEqual({ yaw: -10, pitch: 10, hfov: 100 });
    expect(m.animated).toEqual({});
  });

  it("starts an animated move at its start", () => {
    const m = motion();
    animateTo(m, "yaw", 90, 100);
    stepMotion(m, 50, limits);

    expect(m.view.yaw).toBe(0);
  });

  it("turns with the held keys, accelerating", () => {
    const turns: Record<number, [number, number]> = {
      2: [0, 0.2],
      6: [0, 0.2],
      3: [0, -0.2],
      7: [0, -0.2],
      4: [-0.2, 0],
      8: [-0.2, 0],
      5: [0.2, 0],
      9: [0.2, 0],
    };
    for (const [index, [yaw, pitch]] of Object.entries(turns)) {
      const m = motion();
      m.keys[Number(index)] = true;
      step(m, UNIT);
      expect(m.view.yaw).toBeCloseTo(yaw);
      expect(m.view.pitch).toBeCloseTo(pitch);
    }
  });

  it("has no inertia on the axes the keys hold", () => {
    const m = motion();
    m.keys[5] = true;
    m.keys[2] = true;
    m.speed.hfov = -1;
    step(m, UNIT);

    expect(m.view.hfov).toBeCloseTo(99.15);
    expect(m.view.yaw).toBeCloseTo(0.2);
    expect(m.view.pitch).toBeCloseTo(0.2);
  });

  it("stops the axes of opposite keys", () => {
    const m = motion();
    m.keys = [false, false, true, false, false, false, false, true, true, true];
    m.speed = { yaw: 1, pitch: 1, hfov: 0 };
    step(m, UNIT);

    expect(m.speed).toEqual({ yaw: 0, pitch: 0, hfov: 0 });
  });
});

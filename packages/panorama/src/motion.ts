import { clamp, easeInOut, type HfovLimits, type View } from "./camera";

/**
 * The motion of the view between the gestures: the inertia, the held keys
 * and the animated moves (setHfov, double click)
 */

export type Axis = keyof View;

type AnimatedMove = {
  start: number;
  from: number;
  to: number;
  duration: number;
};

/**
 * The keys handled, by their index in the keys held: up, down, left, right
 * (arrows), then up, down, left, right (WASD). Indexes 0 and 1 are the zoom
 * keys, off in the player: the browser keeps them (its zoom with Ctrl +/-).
 */
const KEY_INDEXES: Record<number, number> = {
  38: 2, // Up
  40: 3, // Down
  37: 4, // Left
  39: 5, // Right
  87: 6, // W
  83: 7, // S
  65: 8, // A
  68: 9, // D
};

/** Index in Motion.keys of a key handled by the viewer, if it is */
export const keyIndex = (keyCode: number): number | undefined =>
  KEY_INDEXES[keyCode];

/** Duration (ms) of the animated moves */
export const ANIMATION_DURATION = 1000;

/** Speed (per step unit) under which the view is at rest */
const REST_SPEED = 0.01;

const MAX_SPEED = 5;

const FRICTION = 0.85;

export type Motion = {
  view: View;
  /** Degrees per step unit (see stepMotion) */
  speed: Record<Axis, number>;
  animated: Partial<Record<Axis, AnimatedMove>>;
  /** Held keys, by index (see KEY_INDEXES) */
  keys: boolean[];
  /** Time of the last step, none at rest */
  prevTime?: number;
};

export const createMotion = (view: View): Motion => ({
  view,
  speed: { yaw: 0, pitch: 0, hfov: 0 },
  animated: {},
  keys: Array<boolean>(10).fill(false),
});

const isKeyDown = (motion: Motion, ...indexes: number[]) =>
  indexes.some(index => motion.keys[index]);

/** Whether the view moves by itself: the frames go on */
export const isMoving = ({ keys, animated, speed }: Motion) =>
  keys.some(Boolean) ||
  !!(animated.pitch || animated.yaw || animated.hfov) ||
  Math.abs(speed.yaw) > REST_SPEED ||
  Math.abs(speed.pitch) > REST_SPEED ||
  Math.abs(speed.hfov) > REST_SPEED;

/** Stops the animated moves */
export const stopAnimation = (motion: Motion) => {
  motion.animated = {};
};

/**
 * Animates the axis to the value:
 * the yaw the shortest way round
 */
export function animateTo(
  motion: Motion,
  axis: Axis,
  value: number,
  now: number
) {
  const from = motion.view[axis];
  let to = value;
  if (axis === "yaw") {
    to = ((value + 180) % 360) - 180;
    if (from - to > 180) {
      to += 360;
    } else if (to - from > 180) {
      to -= 360;
    }
  }
  motion.animated[axis] = {
    start: now,
    from,
    to,
    duration: ANIMATION_DURATION,
  };
}

// A step of the animated move of the axis
function animateMove(motion: Motion, axis: Axis, now: number) {
  const move = motion.animated[axis]!;
  const time = clamp((now - move.start) / move.duration, 0, 1);
  let value = move.from + easeInOut(time) * (move.to - move.from);
  if (
    (move.to > move.from && value >= move.to) ||
    (move.to < move.from && value <= move.to) ||
    move.to === move.from
  ) {
    value = move.to;
    motion.speed[axis] = 0;
    delete motion.animated[axis];
  }
  motion.view[axis] = value;
}

/**
 * A step of the motion (the zoom keys are off in the player). Its unit of time grows with the hfov: a wide view turns
 * faster.
 */
export function stepMotion(motion: Motion, now: number, limits: HfovLimits) {
  const { view, speed, animated } = motion;
  const previous = { ...view };
  motion.prevTime ??= now;
  const diff = Math.min(((now - motion.prevTime) * view.hfov) / 1700, 1);

  // - Held keys
  if (isKeyDown(motion, 2, 6)) {
    view.pitch += (speed.pitch * 0.8 + 0.2) * diff;
  }
  if (isKeyDown(motion, 3, 7)) {
    view.pitch += (speed.pitch * 0.8 - 0.2) * diff;
  }
  if (isKeyDown(motion, 4, 8)) {
    view.yaw += (speed.yaw * 0.8 - 0.2) * diff;
  }
  if (isKeyDown(motion, 5, 9)) {
    view.yaw += (speed.yaw * 0.8 + 0.2) * diff;
  }

  // - Animated moves
  (["pitch", "yaw", "hfov"] as const).forEach(axis => {
    if (animated[axis]) {
      animateMove(motion, axis, now);
      previous[axis] = view[axis];
    }
  });

  // - Inertia
  if (diff > 0) {
    if (!isKeyDown(motion, 4, 5, 8, 9) && !animated.yaw) {
      view.yaw += speed.yaw * diff * FRICTION;
    }
    if (!isKeyDown(motion, 2, 3, 6, 7) && !animated.pitch) {
      view.pitch += speed.pitch * diff * FRICTION;
    }
    if (!animated.hfov) {
      view.hfov = clamp(
        view.hfov + speed.hfov * diff * FRICTION,
        limits.minHfov,
        limits.maxHfov
      );
    }
  }

  motion.prevTime = now;
  if (diff > 0) {
    (["yaw", "pitch", "hfov"] as const).forEach(axis => {
      speed[axis] = clamp(
        speed[axis] * 0.8 + ((view[axis] - previous[axis]) / diff) * 0.2,
        -MAX_SPEED,
        MAX_SPEED
      );
    });
  }

  // - Opposite keys
  if (isKeyDown(motion, 2, 6) && isKeyDown(motion, 3, 7)) {
    speed.pitch = 0;
  }
  if (isKeyDown(motion, 4, 8) && isKeyDown(motion, 5, 9)) {
    speed.yaw = 0;
  }
}

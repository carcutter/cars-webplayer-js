/** Direction and field of view of the camera, in degrees */
export type View = { yaw: number; pitch: number; hfov: number };

export type HfovLimits = { minHfov: number; maxHfov: number };

/** A position in the canvas, in CSS pixels from its top left corner */
export type Point = { x: number; y: number };

/** Where a drag started, and the view then */
export type Press = Point & { yaw: number; pitch: number };

const RADIANS_PER_DEGREE = Math.PI / 180;

export const toRadians = (degrees: number) => degrees * RADIANS_PER_DEGREE;

const toDegrees = (radians: number) => radians / RADIANS_PER_DEGREE;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/**
 * Vertical field of view of the hfov, in a viewport of the ratio
 * height / width
 */
export const verticalFov = (hfov: number, ratio: number) =>
  toDegrees(2 * Math.atan(Math.tan(toRadians(hfov) / 2) * ratio));

/**
 * The view as drawn: the yaw back by a turn past 180°, the pitch up to the
 * poles, the hfov within its limits
 */
export const clampView = (view: View, limits: HfovLimits): View => ({
  yaw:
    view.yaw > 180
      ? view.yaw - 360
      : view.yaw < -180
        ? view.yaw + 360
        : view.yaw,
  pitch: clamp(view.pitch, -90, 90),
  hfov: clamp(view.hfov, limits.minHfov, limits.maxHfov),
});

/** The view dragged with the mouse from the press (onDocumentMouseMove) */
export function mouseDrag(
  press: Press,
  point: Point,
  width: number,
  height: number,
  hfov: number
): { yaw: number; pitch: number } {
  const angle = (position: number, size: number) =>
    toDegrees(Math.atan((position / size) * 2 - 1));
  const vfov = verticalFov(hfov, height / width);
  return {
    yaw:
      ((angle(press.x, width) - angle(point.x, width)) * hfov) / 90 + press.yaw,
    pitch:
      ((angle(point.y, height) - angle(press.y, height)) * vfov) / 90 +
      press.pitch,
  };
}

/**
 * The view dragged with touches from the press (onDocumentTouchMove): about
 * the point under the finger, whatever the zoom
 */
export function touchDrag(
  press: Press,
  point: Point,
  hfov: number
): { yaw: number; pitch: number } {
  const degreesPerPixel = hfov / 360;
  return {
    yaw: (press.x - point.x) * degreesPerPixel + press.yaw,
    pitch: (point.y - press.y) * degreesPerPixel + press.pitch,
  };
}

/** Direction of a point of the canvas (mouseEventToCoords) */
export function pointDirection(
  view: View,
  point: Point,
  width: number,
  height: number
): { yaw: number; pitch: number } {
  const x = (point.x / width) * 2 - 1;
  const y = ((1 - (point.y / height) * 2) * height) / width;
  const focal = 1 / Math.tan(toRadians(view.hfov) / 2);
  const sin = Math.sin(toRadians(view.pitch));
  const cos = Math.cos(toRadians(view.pitch));
  const a = focal * cos - y * sin;
  const root = Math.sqrt(x * x + a * a);
  const pitch = toDegrees(Math.atan((y * cos + focal * sin) / root));
  let yaw = toDegrees(Math.atan2(x / root, a / root)) + view.yaw;
  if (yaw < -180) {
    yaw += 360;
  }
  if (yaw > 180) {
    yaw -= 360;
  }
  return { yaw, pitch };
}

/** Ease in and out: the timing of the animations */
export const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

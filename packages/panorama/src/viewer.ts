import {
  clamp,
  clampView,
  type HfovLimits,
  mouseDrag,
  type Point,
  pointDirection,
  type Press,
  touchDrag,
  type View,
} from "./camera";
import { attachControls } from "./controls";
import { decodeParts } from "./decode";
import { downloadImage } from "./load";
import {
  animateTo,
  createMotion,
  isMoving,
  stepMotion,
  stopAnimation,
} from "./motion";
import { createRenderer, hasHighPrecision, type Renderer } from "./renderer";

export type PanoramaViewerOptions = View &
  HfovLimits & {
    /** URL of the equirectangular image */
    image: string;
    /** Download progress of the image, from 0 to 100 */
    onProgress?: (percent: number) => void;
    /** The panorama is drawn */
    onLoad?: () => void;
    /** No WebGL, or the image can't be loaded */
    onError?: () => void;
  };

export type PanoramaViewer = {
  getHfov: () => number;
  /** Zooms to the hfov, animated */
  setHfov: (hfov: number) => void;
  destroy: () => void;
};

/**
 * Longest pause (ms) between the last move of a drag and its release for
 * inertia, with the mouse and with touches
 */
const MOUSE_RELEASE_PAUSE = 15;
const TOUCH_RELEASE_PAUSE = 150;

/** Change of the hfov per pixel of change of the distance of a pinch */
const PINCH_HFOV_PER_PIXEL = 0.1;

/** Widest texture in medium precision: see hasHighPrecision */
const MEDIUM_PRECISION_TEXTURE_SIZE = 1024;

/**
 * Wait (ms) for the restoration of a lost WebGL context, while the page is
 * visible: an error after
 */
export const CONTEXT_RESTORE_TIMEOUT = 3000;

/** Highest density drawn: the cost of a pixel is the same in the shader */
const MAX_DENSITY = 2;

const midpoint = ([first, second]: Point[]): Point => ({
  x: first.x + (second.x - first.x) * 0.5,
  y: first.y + (second.y - first.y) * 0.5,
});

const distance = ([first, second]: Point[]) =>
  Math.hypot(first.x - second.x, first.y - second.y);

/**
 * Draws the equirectangular panorama in a canvas filling the container. Its
 * interactions: the mouse and touch drags, the pinch, the wheel, the double
 * click and the keys, with inertia and animations. It draws only while the view moves.
 */
export function createPanoramaViewer(
  container: HTMLElement,
  options: PanoramaViewerOptions
): PanoramaViewer {
  const limits: HfovLimits = {
    minHfov: options.minHfov,
    maxHfov: options.maxHfov,
  };
  const clampHfov = (hfov: number) =>
    clamp(hfov, limits.minHfov, limits.maxHfov);
  const motion = createMotion({
    yaw: options.yaw,
    pitch: options.pitch,
    hfov: options.hfov,
  });

  const canvas = document.createElement("canvas");
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.outline = "none";
  // Focused by a click, for the keys
  canvas.tabIndex = 0;
  container.appendChild(canvas);
  // Size of the canvas in CSS pixels
  let width = 0;
  let height = 0;

  // A single triangle: no antialiasing, depth nor stencil
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    stencil: false,
  });
  let renderer: Renderer | null = null;
  let image: Blob | null = null;
  let isLoaded = false;
  // Reported once: not again after a restored context
  let isLoadReported = false;
  let isDestroyed = false;
  let frame: number | null = null;
  let cancelDownload: (() => void) | null = null;

  // -- Interaction
  let isInteracting = false;
  let latestInteraction = 0;
  let press: Press = { x: 0, y: 0, yaw: 0, pitch: 0 };
  let pinchDistance = -1;

  // The inputs are the page's until the panorama is drawn (the carrousel
  // slides over a loading one)
  const setLoaded = (loaded: boolean) => {
    isLoaded = loaded;
    canvas.style.touchAction = loaded ? "none" : "";
    canvas.style.cursor = loaded ? "grab" : "";
  };

  // -- Frames
  const render = () => {
    motion.view = clampView(motion.view, limits);
    if (isLoaded) {
      renderer!.draw(motion.view);
    }
  };

  const animate = () => {
    frame = null;
    render();
    if (isInteracting) {
      frame = requestAnimationFrame(animate);
    } else if (isLoaded && isMoving(motion)) {
      stepMotion(motion, performance.now(), limits);
      frame = requestAnimationFrame(animate);
    } else {
      motion.prevTime = undefined;
    }
  };

  const animateInit = () => {
    if (frame === null && !isDestroyed) {
      animate();
    }
  };

  // -- Size: the container's, at the density of the screen
  const resizeObserver = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    const density = Math.min(devicePixelRatio, MAX_DENSITY);
    // Setting the size clears the canvas: drawn again at once
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    render();
  });
  resizeObserver.observe(canvas);

  // -- Inputs
  const startInteraction = (point: Point) => {
    stopAnimation(motion);
    motion.speed.hfov = 0;
    isInteracting = true;
    latestInteraction = performance.now();
    press = { ...point, yaw: motion.view.yaw, pitch: motion.view.pitch };
    animateInit();
  };

  // The view of a move, its speed kept until the next one
  const moveTo = (next: { yaw: number; pitch: number }) => {
    const { view, speed } = motion;
    speed.yaw = ((next.yaw - view.yaw) % 360) * 0.2;
    view.yaw = next.yaw;
    speed.pitch = (next.pitch - view.pitch) * 0.2;
    view.pitch = next.pitch;
  };

  // Inertia after a move, not after a pause
  const endInteraction = (maxPause: number) => {
    isInteracting = false;
    const now = performance.now();
    if (now - latestInteraction > maxPause) {
      motion.speed.yaw = 0;
      motion.speed.pitch = 0;
    }
    latestInteraction = now;
  };

  // One finger drags, two pinch
  const startTouches = (touches: Point[]) => {
    const isPinch = touches.length === 2;
    if (isPinch) {
      pinchDistance = distance(touches);
    }
    startInteraction(isPinch ? midpoint(touches) : touches[0]);
  };

  const detachControls = attachControls(canvas, {
    isEnabled: () => isLoaded,
    onMouseDown(point) {
      canvas.style.cursor = "grabbing";
      startInteraction(point);
    },
    onMouseMove(point) {
      if (!isInteracting || !isLoaded) return;
      latestInteraction = performance.now();
      moveTo(mouseDrag(press, point, width, height, motion.view.hfov));
    },
    onMouseUp() {
      if (!isInteracting) return;
      endInteraction(MOUSE_RELEASE_PAUSE);
      canvas.style.cursor = "grab";
    },
    // The center of two fingers, which pinch
    onTouchStart: startTouches,
    onTouchMove(touches) {
      latestInteraction = performance.now();
      if (!isInteracting) return;
      const isPinch = touches.length === 2 && pinchDistance !== -1;
      if (isPinch) {
        const pinch = distance(touches);
        motion.view.hfov = clampHfov(
          motion.view.hfov + (pinchDistance - pinch) * PINCH_HFOV_PER_PIXEL
        );
        pinchDistance = pinch;
      }
      moveTo(
        touchDrag(
          press,
          isPinch ? midpoint(touches) : touches[0],
          motion.view.hfov
        )
      );
    },
    onTouchEnd(touches) {
      pinchDistance = -1;
      // A finger left: the drag (or the pinch) goes on from where they are
      // (the time of its last move kept, for the pause before the release)
      if (touches.length > 0) {
        const lastMove = latestInteraction;
        startTouches(touches);
        latestInteraction = lastMove;
      } else {
        endInteraction(TOUCH_RELEASE_PAUSE);
      }
    },
    // Zoomed at once, then by inertia
    onWheel({ wheelDeltaY, wheelDelta, detail }) {
      stopAnimation(motion);
      latestInteraction = performance.now();
      const { view, speed } = motion;
      if (wheelDeltaY) {
        view.hfov = clampHfov(view.hfov - wheelDeltaY * 0.05);
        speed.hfov = wheelDelta! < 0 ? 1 : -1;
      } else if (wheelDelta) {
        view.hfov = clampHfov(view.hfov - wheelDelta * 0.05);
        speed.hfov = wheelDelta < 0 ? 1 : -1;
      } else if (detail) {
        view.hfov = clampHfov(view.hfov + detail * 1.5);
        speed.hfov = detail > 0 ? 1 : -1;
      }
      animateInit();
    },
    // Zoomed in to the point, or back out
    onDoubleClick(point) {
      const now = performance.now();
      if (motion.view.hfov === limits.minHfov) {
        animateTo(motion, "hfov", clampHfov(options.hfov), now);
      } else {
        const { yaw, pitch } = pointDirection(
          motion.view,
          point,
          width,
          height
        );
        animateTo(motion, "pitch", pitch, now);
        animateTo(motion, "yaw", yaw, now);
        animateTo(motion, "hfov", limits.minHfov, now);
      }
      animateInit();
    },
    onKeyDown() {
      stopAnimation(motion);
      latestInteraction = performance.now();
    },
    onKey(index, isDown) {
      const isChanged = motion.keys[index] !== isDown;
      motion.keys[index] = isDown;
      if (isChanged && isDown) {
        motion.prevTime = performance.now();
        animateInit();
      }
    },
    onBlur() {
      motion.keys.fill(false);
    },
  });

  // -- Loading: download, decode, upload
  const fail = () => {
    if (!isDestroyed && !gl?.isContextLost()) {
      options.onError?.();
    }
  };

  const upload = async (target: Renderer, blob: Blob, maxSize: number) => {
    let decoded;
    try {
      decoded = await decodeParts(blob, maxSize);
    } catch {
      if (renderer === target) fail();
      return;
    }
    // Replaced (lost context) or destroyed meanwhile
    const isCurrent = renderer === target;
    const isUploaded = isCurrent && target.setImage(decoded.parts);
    decoded.release();
    if (!isCurrent) return;
    if (!isUploaded) {
      fail();
      return;
    }
    setLoaded(true);
    animateInit();
    if (!isLoadReported) {
      isLoadReported = true;
      options.onLoad?.();
    }
  };

  // Largest texture of the current renderer
  let maxTextureSize = 0;

  // The renderer, then the image: downloaded once (even across a lost
  // context), uploaded to the renderer current when it comes
  const start = () => {
    renderer = gl && createRenderer(gl);
    if (!gl || !renderer) {
      fail();
      return;
    }
    maxTextureSize = hasHighPrecision(gl)
      ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
      : MEDIUM_PRECISION_TEXTURE_SIZE;
    // Restored context: the image is decoded again, not downloaded again
    if (image) {
      void upload(renderer, image, maxTextureSize);
      return;
    }
    // Restored context while it downloads: uploaded once downloaded
    if (cancelDownload) return;
    cancelDownload = downloadImage(options.image, {
      onProgress: percent => options.onProgress?.(percent),
      onLoad: blob => {
        cancelDownload = null;
        image = blob;
        // Lost context: uploaded once restored
        if (renderer) {
          void upload(renderer, blob, maxTextureSize);
        }
      },
      onError: () => {
        // Downloaded again once restored, if the context is lost
        cancelDownload = null;
        fail();
      },
    });
  };

  // The browser drops the oldest contexts past its limit (many players on a
  // page) or on a GPU reset, and may restore them
  let restoreTimeout: ReturnType<typeof setTimeout> | null = null;
  const onContextLost = (event: Event) => {
    // Without it, the context is never restored
    event.preventDefault();
    setLoaded(false);
    isInteracting = false;
    // Their keyup may come while lost, unheard
    motion.keys.fill(false);
    renderer = null;
    // Chrome doesn't restore the contexts dropped past its limit; mobile
    // browsers restore those of a hidden page once it shows again: the wait
    // counts while it is visible only
    const waitForRestore = () => {
      restoreTimeout = setTimeout(() => {
        if (document.hidden) {
          waitForRestore();
        } else {
          restoreTimeout = null;
          options.onError?.();
        }
      }, CONTEXT_RESTORE_TIMEOUT);
    };
    waitForRestore();
  };
  const onContextRestored = () => {
    clearTimeout(restoreTimeout!);
    restoreTimeout = null;
    start();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  start();

  return {
    getHfov: () => motion.view.hfov,
    setHfov(hfov) {
      animateTo(motion, "hfov", clampHfov(hfov), performance.now());
      animateInit();
    },
    destroy() {
      isDestroyed = true;
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
      cancelDownload?.();
      detachControls();
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      if (restoreTimeout !== null) {
        clearTimeout(restoreTimeout);
      }
      renderer?.destroy();
      renderer = null;
      image = null;
      // Frees the context at once, not when garbage collected: browsers
      // limit the live ones
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}

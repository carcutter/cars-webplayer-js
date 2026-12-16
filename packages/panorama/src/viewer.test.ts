import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  type MockInstance,
  vi,
} from "vitest";

import { attachControls, type ControlsHandlers } from "./controls";
import { decodeParts } from "./decode";
import { createFakeGl, type FakeGl } from "./gl.fixture";
import { downloadImage } from "./load";
import { ANIMATION_DURATION } from "./motion";
import {
  CONTEXT_RESTORE_TIMEOUT,
  createPanoramaViewer,
  type PanoramaViewerOptions,
} from "./viewer";

vi.mock("./load", () => ({ downloadImage: vi.fn() }));
vi.mock("./decode", () => ({ decodeParts: vi.fn() }));
vi.mock("./controls", () => ({ attachControls: vi.fn() }));

type DownloadCallbacks = Parameters<typeof downloadImage>[1];

const image = new Blob(["pano"]);
const part = {} as TexImageSource;

describe("createPanoramaViewer", () => {
  let container: HTMLElement;
  let gl: FakeGl;
  let download: DownloadCallbacks;
  let cancelDownload: Mock<() => void>;
  let release: Mock<() => void>;
  let resize: (width: number, height: number) => void;
  let options: PanoramaViewerOptions;
  let getContext: MockInstance;
  let controls: ControlsHandlers;
  let detachControls: Mock<() => void>;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
        "setTimeout",
        "clearTimeout",
      ],
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    gl = createFakeGl();
    getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(() => gl);
    cancelDownload = vi.fn();
    vi.mocked(downloadImage).mockImplementation((_url, callbacks) => {
      download = callbacks;
      return cancelDownload;
    });
    detachControls = vi.fn();
    vi.mocked(attachControls).mockImplementation((_canvas, handlers) => {
      controls = handlers;
      return detachControls;
    });
    release = vi.fn();
    vi.mocked(decodeParts).mockResolvedValue({ parts: [part], release });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          resize = (width, height) =>
            callback(
              [{ contentRect: { width, height } } as ResizeObserverEntry],
              this as unknown as ResizeObserver
            );
        }
        observe() {}
        disconnect() {}
      }
    );
    vi.stubGlobal("devicePixelRatio", 3);
    options = {
      image: "pano.jpg",
      yaw: 0,
      pitch: 0,
      hfov: 100,
      minHfov: 50,
      maxHfov: 100,
      onProgress: vi.fn(),
      onLoad: vi.fn(),
      onError: vi.fn(),
    };
  });

  afterEach(() => {
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const canvas = () => container.querySelector("canvas")!;

  /** The last view drawn: yaw, pitch (degrees) and hfov's tangent */
  const drawnView = () => {
    const call = (name: string) =>
      gl.uniform1f.mock.calls
        .filter(([location]) => location === name)
        .at(-1)?.[1] as number;
    return {
      yaw: (call("u_yaw") * 180) / Math.PI,
      pitch: (call("u_pitch") * 180) / Math.PI,
    };
  };

  /** Creates the viewer, sized, its image downloaded and drawn */
  const loaded = async () => {
    const viewer = createPanoramaViewer(container, options);
    resize(800, 600);
    download.onProgress(40);
    download.onLoad(image);
    await vi.waitFor(() => expect(options.onLoad).toHaveBeenCalled());
    vi.advanceTimersByTime(16);
    return viewer;
  };

  it("fills the container with a canvas, sized at the density of the screen (2 at most)", () => {
    createPanoramaViewer(container, options);
    resize(400, 300);

    expect([canvas().width, canvas().height]).toEqual([800, 600]);
    expect(canvas().style.width).toBe("100%");

    resize(0, 0);
    expect([canvas().width, canvas().height]).toEqual([1, 1]);
  });

  it("downloads, decodes and draws the image, then takes the gestures", async () => {
    await loaded();

    expect(vi.mocked(downloadImage)).toHaveBeenCalledWith(
      "pano.jpg",
      expect.anything()
    );
    expect(options.onProgress).toHaveBeenCalledWith(40);
    expect(vi.mocked(decodeParts)).toHaveBeenCalledWith(image, 4096);
    expect(gl.texImage2D).toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
    expect(gl.drawArrays).toHaveBeenCalled();
    expect(canvas().style.touchAction).toBe("none");
    expect(canvas().style.cursor).toBe("grab");
    expect(options.onError).not.toHaveBeenCalled();
  });

  it("works without the optional callbacks", async () => {
    options = { ...options, onProgress: undefined, onLoad: undefined };
    createPanoramaViewer(container, options);
    download.onProgress(10);
    download.onLoad(image);
    await vi.waitFor(() => expect(release).toHaveBeenCalled());
    expect(canvas().style.touchAction).toBe("none");
  });

  it("decodes small textures in medium precision", () => {
    gl.getShaderPrecisionFormat.mockReturnValue({ precision: 0 });
    createPanoramaViewer(container, options);
    download.onLoad(image);

    expect(vi.mocked(decodeParts)).toHaveBeenCalledWith(image, 1024);
  });

  it("redraws at once when resized, once loaded only", async () => {
    createPanoramaViewer(container, options);
    resize(800, 600);
    expect(gl.drawArrays).not.toHaveBeenCalled();

    await loaded();
    gl.drawArrays.mockClear();
    resize(400, 300);
    expect(gl.drawArrays).toHaveBeenCalledOnce();
  });

  describe("errors", () => {
    it("reports no WebGL", () => {
      getContext.mockReturnValue(null);
      createPanoramaViewer(container, options);

      expect(options.onError).toHaveBeenCalled();
      expect(vi.mocked(downloadImage)).not.toHaveBeenCalled();
    });

    it("reports a context that can't make the renderer", () => {
      gl.createProgram.mockReturnValue(null);
      createPanoramaViewer(container, options);

      expect(options.onError).toHaveBeenCalled();
    });

    it("reports a failed download", () => {
      createPanoramaViewer(container, options);
      download.onError();

      expect(options.onError).toHaveBeenCalled();
    });

    it("reports an image that can't be decoded", async () => {
      vi.mocked(decodeParts).mockRejectedValue(new Error("broken"));
      createPanoramaViewer(container, options);
      download.onLoad(image);

      await vi.waitFor(() => expect(options.onError).toHaveBeenCalled());
    });

    it("reports an image the GPU refuses", async () => {
      gl.getError.mockReturnValue(gl.OUT_OF_MEMORY);
      createPanoramaViewer(container, options);
      download.onLoad(image);

      await vi.waitFor(() => expect(options.onError).toHaveBeenCalled());
      expect(release).toHaveBeenCalled();
      expect(options.onLoad).not.toHaveBeenCalled();
    });

    it("reports nothing once destroyed", async () => {
      vi.mocked(decodeParts).mockRejectedValue(new Error("broken"));
      const viewer = createPanoramaViewer(container, options);
      download.onLoad(image);
      viewer.destroy();
      await Promise.resolve();
      await Promise.resolve();

      expect(options.onError).not.toHaveBeenCalled();
    });
  });

  describe("inputs", () => {
    it("are the page's until the image is drawn", () => {
      createPanoramaViewer(container, options);
      resize(800, 600);

      expect(controls.isEnabled()).toBe(false);
      expect(canvas().style.touchAction).toBe("");
      expect(canvas().style.cursor).toBe("");
      expect(canvas().tabIndex).toBe(0);
    });

    it("turn the view with the mouse, by inertia once released", async () => {
      await loaded();
      expect(controls.isEnabled()).toBe(true);
      controls.onMouseDown({ x: 400, y: 300 });
      expect(canvas().style.cursor).toBe("grabbing");
      for (let x = 390; x >= 300; x -= 10) {
        vi.advanceTimersByTime(16);
        controls.onMouseMove({ x, y: 300 });
      }
      // Released at once: inertia
      controls.onMouseUp();
      expect(canvas().style.cursor).toBe("grab");
      vi.advanceTimersByTime(16);
      const released = drawnView().yaw;
      // atan(-0.25) * 100 / 90
      expect(released).toBeCloseTo(15.6, 0);
      vi.advanceTimersByTime(200);
      const coasting = drawnView().yaw;
      expect(coasting).toBeGreaterThan(released);

      // At rest: no more frames
      vi.advanceTimersByTime(5000);
      gl.drawArrays.mockClear();
      vi.advanceTimersByTime(100);
      expect(gl.drawArrays).not.toHaveBeenCalled();
      expect(drawnView().yaw).toBeGreaterThan(coasting);
    });

    it("have no inertia released after a pause", async () => {
      await loaded();
      controls.onMouseDown({ x: 400, y: 300 });
      controls.onMouseMove({ x: 300, y: 300 });
      vi.advanceTimersByTime(100);
      controls.onMouseUp();
      const released = drawnView().yaw;
      vi.advanceTimersByTime(1000);

      expect(drawnView().yaw).toBe(released);
    });

    it("ignore the mouse moves and releases outside a drag", async () => {
      await loaded();
      controls.onMouseMove({ x: 300, y: 300 });
      controls.onMouseUp();
      vi.advanceTimersByTime(100);

      expect(drawnView().yaw).toBe(0);
      expect(canvas().style.cursor).toBe("grab");
    });

    it("ignore the mouse moves once the context is lost", async () => {
      await loaded();
      controls.onMouseDown({ x: 400, y: 300 });
      canvas().dispatchEvent(
        new Event("webglcontextlost", { cancelable: true })
      );
      controls.onMouseMove({ x: 300, y: 300 });
      controls.onMouseUp();

      expect(canvas().style.cursor).toBe("");
    });

    it("turn the view with a finger, by inertia once released", async () => {
      await loaded();
      controls.onTouchStart([{ x: 400, y: 300 }]);
      for (let x = 390; x >= 300; x -= 10) {
        vi.advanceTimersByTime(16);
        controls.onTouchMove([{ x, y: 300 }]);
      }
      vi.advanceTimersByTime(16);
      // 100 px at 100 / 360 degrees per pixel
      expect(drawnView().yaw).toBeCloseTo(27.78, 1);

      controls.onTouchEnd([]);
      vi.advanceTimersByTime(1000);
      expect(drawnView().yaw).toBeGreaterThan(28);
    });

    it("ignore the touch moves outside a drag", async () => {
      await loaded();
      controls.onTouchMove([{ x: 300, y: 300 }]);
      vi.advanceTimersByTime(100);

      expect(drawnView().yaw).toBe(0);
    });

    it("zoom with a pinch, turning about its center", async () => {
      const viewer = await loaded();
      controls.onTouchStart([
        { x: 300, y: 300 },
        { x: 500, y: 300 },
      ]);
      controls.onTouchMove([
        { x: 250, y: 300 },
        { x: 550, y: 300 },
      ]);
      expect(viewer.getHfov()).toBe(90);

      controls.onTouchMove([
        { x: 0, y: 300 },
        { x: 1000, y: 300 },
      ]);
      expect(viewer.getHfov()).toBe(50);

      // Turned by the move of the center
      vi.advanceTimersByTime(16);
      const pinched = drawnView().yaw;
      expect(pinched).toBeCloseTo((-100 * 50) / 360);

      // The fingers lifted: no pinch until two go down again, the first
      // finger drags (lifted after a pause: no inertia)
      vi.advanceTimersByTime(200);
      controls.onTouchEnd([]);
      vi.advanceTimersByTime(1000);
      controls.onTouchStart([{ x: 0, y: 300 }]);
      controls.onTouchMove([
        { x: 0, y: 300 },
        { x: 100, y: 300 },
      ]);
      vi.advanceTimersByTime(16);
      expect(viewer.getHfov()).toBe(50);
      expect(drawnView().yaw).toBe(pinched);
    });

    it("go on with the finger left after a pinch, from where it is", async () => {
      const viewer = await loaded();
      controls.onTouchStart([
        { x: 300, y: 300 },
        { x: 500, y: 300 },
      ]);
      controls.onTouchEnd([{ x: 500, y: 300 }]);
      controls.onTouchMove([{ x: 464, y: 300 }]);
      vi.advanceTimersByTime(16);

      // 36 px at 100 / 360 degrees per pixel, without a jump to the finger
      expect(drawnView().yaw).toBeCloseTo(10, 1);
      expect(viewer.getHfov()).toBe(100);
    });

    it("have no inertia, the fingers lifted one by one after a pause", async () => {
      await loaded();
      controls.onTouchStart([
        { x: 300, y: 300 },
        { x: 500, y: 300 },
      ]);
      for (let x = 290; x >= 200; x -= 10) {
        vi.advanceTimersByTime(16);
        controls.onTouchMove([
          { x, y: 300 },
          { x: x + 200, y: 300 },
        ]);
      }
      vi.advanceTimersByTime(500);
      const held = drawnView().yaw;
      controls.onTouchEnd([{ x: 400, y: 300 }]);
      controls.onTouchEnd([]);
      vi.advanceTimersByTime(1000);

      expect(drawnView().yaw).toBe(held);
    });

    it("zoom with the wheel at once, then by inertia", async () => {
      const viewer = await loaded();
      controls.onWheel({ wheelDeltaY: 120, wheelDelta: 120 } as never);
      expect(viewer.getHfov()).toBe(94);
      vi.advanceTimersByTime(2000);
      const zoomed = viewer.getHfov();
      expect(zoomed).toBeLessThan(94);

      controls.onWheel({ wheelDelta: -120 } as never);
      expect(viewer.getHfov()).toBeCloseTo(zoomed + 6);
      controls.onWheel({ detail: 3 } as never);
      expect(viewer.getHfov()).toBeCloseTo(zoomed + 10.5);
      controls.onWheel({ wheelDelta: 120 } as never);
      controls.onWheel({ detail: -3 } as never);
      controls.onWheel({ wheelDeltaY: -120, wheelDelta: -120 } as never);
      controls.onWheel({} as never);
      vi.advanceTimersByTime(2000);
      expect(viewer.getHfov()).toBe(100);
    });

    it("zoom in to the point of a double click, then back out", async () => {
      const viewer = await loaded();
      controls.onDoubleClick({ x: 800, y: 300 });
      vi.advanceTimersByTime(2000);
      expect(viewer.getHfov()).toBe(50);
      // The edge of the view, at 100 / 2 degrees
      expect(drawnView().yaw).toBeCloseTo(50, 0);

      controls.onDoubleClick({ x: 0, y: 0 });
      vi.advanceTimersByTime(2000);
      expect(viewer.getHfov()).toBe(100);
      expect(drawnView().yaw).toBeCloseTo(50, 0);
    });

    it("turn the view with the held keys, until blurred", async () => {
      await loaded();
      controls.onKeyDown();
      controls.onKey(5, true);
      controls.onKey(5, true);
      vi.advanceTimersByTime(500);
      const turned = drawnView().yaw;
      expect(turned).toBeGreaterThan(10);

      controls.onBlur();
      vi.advanceTimersByTime(5000);
      const stopped = drawnView().yaw;
      controls.onKey(5, false);
      vi.advanceTimersByTime(500);
      expect(drawnView().yaw).toBe(stopped);
    });

    it("stop the animated moves", async () => {
      const viewer = await loaded();
      viewer.setHfov(50);
      vi.advanceTimersByTime(ANIMATION_DURATION / 2);
      controls.onKeyDown();
      const stopped = viewer.getHfov();
      vi.advanceTimersByTime(ANIMATION_DURATION);

      expect(viewer.getHfov()).toBe(stopped);
    });
  });

  describe("setHfov", () => {
    it("zooms to the hfov within the limits, animated", async () => {
      const viewer = await loaded();
      viewer.setHfov(10);
      vi.advanceTimersByTime(ANIMATION_DURATION / 2);
      expect(viewer.getHfov()).toBeGreaterThan(50);
      expect(viewer.getHfov()).toBeLessThan(100);

      vi.advanceTimersByTime(ANIMATION_DURATION);
      expect(viewer.getHfov()).toBe(50);
    });

    it("waits for the image", () => {
      const viewer = createPanoramaViewer(container, options);
      viewer.setHfov(50);
      vi.advanceTimersByTime(ANIMATION_DURATION * 2);

      expect(viewer.getHfov()).toBe(100);
    });
  });

  describe("a lost WebGL context", () => {
    const lose = () => {
      const event = new Event("webglcontextlost", { cancelable: true });
      canvas().dispatchEvent(event);
      return event;
    };

    it("gives the gestures back, until restored from the kept image", async () => {
      await loaded();
      const event = lose();
      expect(event.defaultPrevented).toBe(true);
      expect(canvas().style.touchAction).toBe("");

      canvas().dispatchEvent(new Event("webglcontextrestored"));
      await vi.waitFor(() => expect(canvas().style.touchAction).toBe("none"));
      expect(vi.mocked(downloadImage)).toHaveBeenCalledOnce();
      expect(vi.mocked(decodeParts)).toHaveBeenCalledTimes(2);
      expect(options.onLoad).toHaveBeenCalledOnce();
    });

    it("forgets the keys held, released maybe while lost", async () => {
      await loaded();
      controls.onKey(4, true);
      vi.advanceTimersByTime(100);
      lose();
      canvas().dispatchEvent(new Event("webglcontextrestored"));
      await vi.waitFor(() => expect(canvas().style.touchAction).toBe("none"));
      // At rest after the inertia, not turning on
      vi.advanceTimersByTime(5000);
      const rested = drawnView().yaw;
      vi.advanceTimersByTime(1000);

      expect(drawnView().yaw).toBe(rested);
    });

    it("drops the image decoded for the lost one", async () => {
      createPanoramaViewer(container, options);
      download.onLoad(image);
      lose();
      await vi.waitFor(() => expect(release).toHaveBeenCalled());

      expect(gl.texImage2D).not.toHaveBeenCalled();
      expect(options.onLoad).not.toHaveBeenCalled();
    });

    it("downloads the image once, uploaded to the restored context", async () => {
      const viewer = createPanoramaViewer(container, options);
      lose();
      canvas().dispatchEvent(new Event("webglcontextrestored"));
      expect(vi.mocked(downloadImage)).toHaveBeenCalledOnce();

      download.onLoad(image);
      await vi.waitFor(() => expect(options.onLoad).toHaveBeenCalled());
      expect(vi.mocked(decodeParts)).toHaveBeenCalledOnce();

      viewer.destroy();
      expect(cancelDownload).not.toHaveBeenCalled();
    });

    it("uploads the image downloaded meanwhile once restored", async () => {
      const viewer = createPanoramaViewer(container, options);
      lose();
      download.onLoad(image);
      expect(vi.mocked(decodeParts)).not.toHaveBeenCalled();

      canvas().dispatchEvent(new Event("webglcontextrestored"));
      await vi.waitFor(() => expect(options.onLoad).toHaveBeenCalled());
      expect(vi.mocked(downloadImage)).toHaveBeenCalledOnce();
      viewer.destroy();
    });

    it("cancels the download running across a restored context", () => {
      const viewer = createPanoramaViewer(container, options);
      lose();
      canvas().dispatchEvent(new Event("webglcontextrestored"));
      viewer.destroy();

      expect(cancelDownload).toHaveBeenCalledOnce();
    });

    it("is an error when not restored while the page is visible", async () => {
      await loaded();
      const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      lose();
      vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT * 3);
      expect(options.onError).not.toHaveBeenCalled();

      hidden.mockReturnValue(false);
      vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT);
      expect(options.onError).toHaveBeenCalledOnce();
    });

    it("isn't an error once restored in time", async () => {
      const viewer = await loaded();
      lose();
      canvas().dispatchEvent(new Event("webglcontextrestored"));
      vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT * 2);

      expect(options.onError).not.toHaveBeenCalled();
      lose();
      viewer.destroy();
      vi.advanceTimersByTime(CONTEXT_RESTORE_TIMEOUT * 2);
      expect(options.onError).not.toHaveBeenCalled();
    });

    it("downloads again once restored, after a failed download", () => {
      createPanoramaViewer(container, options);
      gl.isContextLost.mockReturnValue(true);
      lose();
      download.onError();
      canvas().dispatchEvent(new Event("webglcontextrestored"));

      expect(vi.mocked(downloadImage)).toHaveBeenCalledTimes(2);
    });

    it("isn't an error", () => {
      createPanoramaViewer(container, options);
      gl.isContextLost.mockReturnValue(true);
      download.onError();

      expect(options.onError).not.toHaveBeenCalled();
    });
  });

  it("frees everything once destroyed", async () => {
    const viewer = await loaded();
    viewer.setHfov(50);
    viewer.destroy();
    gl.drawArrays.mockClear();
    vi.advanceTimersByTime(100);

    expect(gl.drawArrays).not.toHaveBeenCalled();
    expect(detachControls).toHaveBeenCalled();
    expect(gl.deleteProgram).toHaveBeenCalled();
    expect(gl.getExtension).toHaveBeenCalledWith("WEBGL_lose_context");
    expect(container.querySelector("canvas")).toBeNull();

    // No frame requested anymore
    viewer.setHfov(100);
    vi.advanceTimersByTime(100);
    expect(gl.drawArrays).not.toHaveBeenCalled();
  });

  it("cancels its download once destroyed", () => {
    const viewer = createPanoramaViewer(container, options);
    viewer.destroy();

    expect(cancelDownload).toHaveBeenCalled();
  });

  it("is destroyed without WebGL", () => {
    getContext.mockReturnValue(null);
    const viewer = createPanoramaViewer(container, options);
    viewer.destroy();

    expect(container.querySelector("canvas")).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

import { downloadImage } from "./load";

const callbacks = () => ({
  onProgress: vi.fn(),
  onLoad: vi.fn(),
  onError: vi.fn(),
});

/** A response streaming the chunks, with a size when given */
const streamed = (chunks: number[][], size?: number) =>
  new Response(
    new ReadableStream({
      start(controller) {
        chunks.forEach(chunk => controller.enqueue(new Uint8Array(chunk)));
        controller.close();
      },
    }),
    {
      headers: {
        "content-type": "image/jpeg",
        ...(size === undefined ? {} : { "content-length": String(size) }),
      },
    }
  );

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe("downloadImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports the progress of the download, then the image", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          streamed(
            [
              [1, 2],
              [3, 4],
            ],
            4
          )
        )
      )
    );
    const handlers = callbacks();
    downloadImage("pano.jpg", handlers);
    await vi.waitFor(() => expect(handlers.onLoad).toHaveBeenCalled());

    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      "pano.jpg",
      expect.anything()
    );
    expect(handlers.onProgress.mock.calls).toEqual([[50], [100], [100]]);
    const image = handlers.onLoad.mock.calls[0][0] as Blob;
    expect(image.type).toBe("image/jpeg");
    expect(image.size).toBe(4);
    expect(handlers.onError).not.toHaveBeenCalled();
  });

  it("caps the progress of a size smaller than the image", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(streamed([[1, 2, 3]], 2)))
    );
    const handlers = callbacks();
    downloadImage("pano.jpg", handlers);
    await vi.waitFor(() => expect(handlers.onLoad).toHaveBeenCalled());

    expect(handlers.onProgress.mock.calls).toEqual([[100], [100]]);
  });

  it("reports the end only, without the size of the image", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(streamed([[1, 2]])))
    );
    const handlers = callbacks();
    downloadImage("pano.jpg", handlers);
    await vi.waitFor(() => expect(handlers.onLoad).toHaveBeenCalled());

    expect(handlers.onProgress.mock.calls).toEqual([[100]]);
  });

  it("types the image as given, or not at all", async () => {
    const response = streamed([[1]], 1);
    response.headers.delete("content-type");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(response))
    );
    const handlers = callbacks();
    downloadImage("pano.jpg", handlers);
    await vi.waitFor(() => expect(handlers.onLoad).toHaveBeenCalled());

    expect((handlers.onLoad.mock.calls[0][0] as Blob).type).toBe("");
  });

  it("reports an error for a failed response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 404 })))
    );
    const handlers = callbacks();
    downloadImage("pano.jpg", handlers);
    await vi.waitFor(() => expect(handlers.onError).toHaveBeenCalled());

    expect(handlers.onLoad).not.toHaveBeenCalled();
  });

  it("reports nothing once cancelled", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, { signal }: RequestInit) =>
          new Promise((_resolve, reject) =>
            signal!.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError"))
            )
          )
      )
    );
    const handlers = callbacks();
    const cancel = downloadImage("pano.jpg", handlers);
    cancel();
    await settle();

    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onLoad).not.toHaveBeenCalled();
  });
});

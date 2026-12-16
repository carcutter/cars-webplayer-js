import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";

import { decodeParts } from "./decode";

class FakeBitmap {
  close = vi.fn();
  constructor(
    public width: number,
    public height: number
  ) {}
}

const image = new Blob([], { type: "image/jpeg" });

describe("decodeParts", () => {
  let drawImage: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("with createImageBitmap", () => {
    let source: FakeBitmap;

    const stubBitmaps = (width: number, height: number) => {
      source = new FakeBitmap(width, height);
      vi.stubGlobal("ImageBitmap", FakeBitmap);
      vi.stubGlobal(
        "createImageBitmap",
        vi.fn(
          (input: unknown, _x?: number, _y?: number, w?: number, h?: number) =>
            Promise.resolve(input === image ? source : new FakeBitmap(w!, h!))
        )
      );
    };

    it("keeps an image the GPU takes whole, closed once released", async () => {
      stubBitmaps(4000, 2000);
      const { parts, release } = await decodeParts(image, 4096);

      expect(parts).toEqual([source]);
      release();
      expect(source.close).toHaveBeenCalled();
    });

    it("cuts a wider image in its two halves, without scaling them", async () => {
      stubBitmaps(5888, 2944);
      const { parts, release } = await decodeParts(image, 4096);

      expect(vi.mocked(createImageBitmap)).toHaveBeenCalledWith(
        source,
        0,
        0,
        2944,
        2944
      );
      expect(vi.mocked(createImageBitmap)).toHaveBeenCalledWith(
        source,
        2944,
        0,
        2944,
        2944
      );
      expect(parts).toHaveLength(2);
      expect(source.close).toHaveBeenCalled();
      release();
      parts.forEach(part =>
        expect((part as unknown as FakeBitmap).close).toHaveBeenCalled()
      );
    });

    it("overlaps the halves of an odd width by a column", async () => {
      stubBitmaps(8191, 4096);
      await decodeParts(image, 4096);

      expect(vi.mocked(createImageBitmap)).toHaveBeenCalledWith(
        source,
        0,
        0,
        4096,
        4096
      );
      expect(vi.mocked(createImageBitmap)).toHaveBeenCalledWith(
        source,
        4095,
        0,
        4096,
        4096
      );
    });

    it("scales down halves still too large", async () => {
      stubBitmaps(5888, 2944);
      const { parts, release } = await decodeParts(image, 1024);

      expect(parts).toHaveLength(2);
      const [left, right] = parts as HTMLCanvasElement[];
      expect([left.width, left.height]).toEqual([1024, 1024]);
      expect(drawImage).toHaveBeenCalledWith(
        source,
        2944,
        0,
        2944,
        2944,
        0,
        0,
        1024,
        1024
      );
      expect(right).toBeInstanceOf(HTMLCanvasElement);
      expect(source.close).toHaveBeenCalled();
      release();
    });
  });

  describe("without createImageBitmap", () => {
    let revokeObjectURL: Mock;

    beforeEach(() => {
      vi.stubGlobal("createImageBitmap", undefined);
      vi.stubGlobal("ImageBitmap", undefined);
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pano");
      revokeObjectURL = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {});
    });

    const stubImage = (
      width: number,
      height: number,
      decode: () => Promise<void>
    ) => {
      vi.spyOn(HTMLImageElement.prototype, "decode").mockImplementation(decode);
      vi.spyOn(HTMLImageElement.prototype, "width", "get").mockReturnValue(
        width
      );
      vi.spyOn(HTMLImageElement.prototype, "height", "get").mockReturnValue(
        height
      );
    };

    it("decodes the image in an <img>, drawn in canvases", async () => {
      stubImage(5888, 2944, () => Promise.resolve());
      const { parts, release } = await decodeParts(image, 4096);

      expect(revokeObjectURL).toHaveBeenCalledWith("blob:pano");
      expect(parts).toHaveLength(2);
      expect(parts[0]).toBeInstanceOf(HTMLCanvasElement);
      release();
    });

    it("keeps an <img> the GPU takes whole", async () => {
      stubImage(2000, 1000, () => Promise.resolve());
      const { parts } = await decodeParts(image, 4096);

      expect(parts[0]).toBeInstanceOf(HTMLImageElement);
    });

    it("fails with the image, revoking its URL", async () => {
      stubImage(0, 0, () => Promise.reject(new Error("broken")));

      await expect(decodeParts(image, 4096)).rejects.toThrow("broken");
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:pano");
    });
  });
});

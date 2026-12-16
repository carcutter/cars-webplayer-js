type Source = ImageBitmap | HTMLImageElement;

/** Decodes the image, off the main thread where the browser can */
async function decode(image: Blob): Promise<Source> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(image);
  }
  const url = URL.createObjectURL(image);
  try {
    const element = new Image();
    element.src = url;
    await element.decode();
    return element;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// No ImageBitmap where createImageBitmap is missing (Safari before 15)
const isBitmap = (part: TexImageSource): part is ImageBitmap =>
  typeof ImageBitmap !== "undefined" && part instanceof ImageBitmap;

const close = (part: TexImageSource) => {
  if (isBitmap(part)) {
    part.close();
  }
};

/**
 * The parts of the image to upload as textures, each at most maxSize wide
 * and high: the whole image, or its left and right halves when it is wider
 * (a 5888 px panorama on a GPU limited to 4096), scaled down only when a
 * part is still too large. Release them once uploaded.
 */
export async function decodeParts(
  image: Blob,
  maxSize: number
): Promise<{ parts: TexImageSource[]; release: () => void }> {
  const source = await decode(image);
  const count = source.width > maxSize ? 2 : 1;
  // Halves of an odd width overlap by a column: equal, and none is lost
  const width = Math.ceil(source.width / count);
  const left = (index: number) => index * (source.width - width);
  const { height } = source;
  const scale = Math.min(1, maxSize / width, maxSize / height);

  let parts: TexImageSource[];
  if (scale === 1 && count === 1) {
    parts = [source];
  } else if (scale === 1 && isBitmap(source)) {
    parts = await Promise.all(
      [0, 1].map(index =>
        createImageBitmap(source, left(index), 0, width, height)
      )
    );
    source.close();
  } else {
    parts = Array.from({ length: count }, (_, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas
        .getContext("2d")!
        .drawImage(
          source,
          left(index),
          0,
          width,
          height,
          0,
          0,
          canvas.width,
          canvas.height
        );
      return canvas;
    });
    close(source);
  }

  return { parts, release: () => parts.forEach(close) };
}

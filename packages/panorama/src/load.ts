type DownloadCallbacks = {
  /** From 0 to 100, when the server gives the size of the image */
  onProgress: (percent: number) => void;
  onLoad: (image: Blob) => void;
  onError: () => void;
};

/**
 * Downloads the image, reporting its progress, without patching
 * XMLHttpRequest for the page. Returns its cancellation.
 */
export function downloadImage(
  url: string,
  { onProgress, onLoad, onError }: DownloadCallbacks
): () => void {
  const controller = new AbortController();

  const download = async () => {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    // A compressed response gives its compressed size: the image's is larger
    const total = Number(response.headers.get("content-length"));
    if (!response.body || !(total > 0)) {
      return response.blob();
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onProgress(Math.min(100, Math.round((loaded / total) * 100)));
    }
    return new Blob(chunks, {
      type: response.headers.get("content-type") ?? "",
    });
  };

  download().then(
    image => {
      onProgress(100);
      onLoad(image);
    },
    () => {
      if (!controller.signal.aborted) {
        onError();
      }
    }
  );

  return () => controller.abort();
}

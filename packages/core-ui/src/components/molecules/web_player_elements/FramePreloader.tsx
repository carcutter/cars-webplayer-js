import { memo, useRef } from "react";

import type { ImageWithHotspots } from "@car-cutter/core";

import CdnImage from "../../atoms/CdnImage";

type Props = {
  images: ImageWithHotspots[];
  onFrameLoad: (index: number, imgEl: HTMLImageElement) => void;
  onFrameError?: () => void;
  resolvedFrameUrls: React.MutableRefObject<string[]>;
};

/**
 * FramePreloader renders hidden CdnImage elements to preload the frames of a
 * spin via srcSet. Their onLoad captures the selected candidate (currentSrc).
 *
 * Memoized: it re-renders only when its props change, not on each spin start
 * or end of its parent.
 */
const FramePreloader: React.FC<Props> = ({
  images,
  onFrameLoad,
  onFrameError,
  resolvedFrameUrls,
}) => {
  // Per frame index, the src its <img> last loaded
  const loadedSrcs = useRef<(string | null)[]>([]);

  return (
    <div className="absolute size-0 overflow-hidden opacity-0">
      {images.map((image, i) => (
        <CdnImage
          // Index key: a spin may repeat a frame URL
          key={i}
          src={image.src}
          className="size-full object-cover"
          onLoad={e => {
            loadedSrcs.current[i] = e.currentTarget.getAttribute("src");
            onFrameLoad(i, e.currentTarget);
          }}
          onError={e => {
            // A failed bigger candidate of a frame already loaded keeps the
            // frame already resolved: only a frame never loaded is an error
            if (
              !resolvedFrameUrls.current[i] ||
              loadedSrcs.current[i] !== e.currentTarget.getAttribute("src")
            ) {
              onFrameError?.();
            }
          }}
        />
      ))}
    </div>
  );
};

export default memo(FramePreloader);

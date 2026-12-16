import { useEffect, useRef, useState } from "react";

import {
  createPanoramaViewer,
  type PanoramaViewer,
} from "@car-cutter/panorama";

import { HFOV, MAX_HFOV, MIN_HFOV, PITCH, YAW } from "../const/panorama";

type PanoramaViewerConfig = {
  image: string;
  /** Downloads and draws the panorama: nothing before */
  autoLoad: boolean;
};

type PanoramaViewerCallbacks = {
  onLoad?: () => void;
  onError?: () => void;
};

type PanoramaViewerState = {
  viewerRef: React.RefObject<PanoramaViewer | null>;
  /** Download progress of the image, from 0 to 100 */
  progress: number;
  isLoading: boolean;
  /** The panorama is drawn */
  isLoaded: boolean;
};

/** Draws the equirectangular image in the container once autoLoad is set */
export function usePanoramaViewer(
  containerRef: React.RefObject<HTMLDivElement | null>,
  config: PanoramaViewerConfig,
  callbacks: PanoramaViewerCallbacks
): PanoramaViewerState {
  const viewerRef = useRef<PanoramaViewer | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const [progress, setProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !config.autoLoad) return;

    setProgress(0);
    setIsLoading(true);
    setIsLoaded(false);

    const viewer = createPanoramaViewer(container, {
      image: config.image,
      yaw: YAW,
      pitch: PITCH,
      hfov: HFOV,
      minHfov: MIN_HFOV,
      maxHfov: MAX_HFOV,
      onProgress: setProgress,
      onLoad: () => {
        setIsLoading(false);
        setIsLoaded(true);
        callbacksRef.current.onLoad?.();
      },
      // Also a lost WebGL context, never restored, after the load
      onError: () => {
        setIsLoading(false);
        setIsLoaded(false);
        callbacksRef.current.onError?.();
      },
    });
    viewerRef.current = viewer;

    return () => {
      viewerRef.current = null;
      viewer.destroy();
    };
    // Callbacks are synced via ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.image, config.autoLoad]);

  return { viewerRef, progress, isLoading, isLoaded };
}

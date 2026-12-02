import { useCallback, useState } from "react";

/**
 * The URL's search params once the pending writes are applied. Writes are
 * coalesced: a colour picker fires on every drag step, and Safari throws after
 * 100 `history.replaceState` calls in 10 s.
 */
let pendingParams: URLSearchParams | null = null;
let flushTimeout: ReturnType<typeof setTimeout> | undefined;

const FLUSH_DELAY = 200;

/** Writes the pending search params to the URL now (e.g. before copying it) */
export const flushSearchParams = () => {
  clearTimeout(flushTimeout);
  flushTimeout = undefined;

  if (!pendingParams) {
    return;
  }

  const search = pendingParams.toString();
  pendingParams = null;

  // FUTURE: use pushState & subscribe to update params (especially for back/forward)
  window.history.replaceState(
    {},
    "",
    search ? `${window.location.pathname}?${search}` : window.location.pathname
  );
};

// A reload or a closed tab right after a change keeps it
window.addEventListener("pagehide", flushSearchParams);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    flushSearchParams();
  }
});

const writeSearchParam = (key: string, value: string | undefined) => {
  pendingParams ??= new URLSearchParams(window.location.search);

  if (value === undefined) {
    pendingParams.delete(key);
  } else {
    pendingParams.set(key, value);
  }

  flushTimeout ??= setTimeout(flushSearchParams, FLUSH_DELAY);
};

export function useSearchParam<T extends string | boolean = string>(
  key: string,
  defaultValue: T = "" as T
): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const queryParam = new URLSearchParams(window.location.search).get(key);

    if (!queryParam) {
      return defaultValue;
    }

    if (typeof defaultValue === "boolean") {
      return (queryParam === "true") as T;
    }

    return queryParam as T;
  });

  const set = useCallback(
    (v: T) => {
      setValue(v);

      const vString = v.toString();
      writeSearchParam(
        key,
        v === defaultValue || !vString ? undefined : vString
      );
    },
    [defaultValue, key]
  );

  return [value, set];
}

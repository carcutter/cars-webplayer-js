/**
 * This file implements a simplified version of the library react-query.
 * Unexpected behavior may occur
 */

import { useEffect, useState } from "react";

import { type Composition } from "@car-cutter/core";

async function getComposition(url: string): Promise<Composition> {
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Failed to fetch composition: ${res.statusText}`);
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) {
    throw new Error(
      `Unexpected response content-type "${contentType}" for composition URL: ${url}`
    );
  }

  const data = (await res.json()) as Composition;

  return data;
}

const cache = new Map<string, Composition | Promise<Composition>>();

type State =
  | {
      status: "pending" | "fetching";
      data?: never;
      isSuccess: false;
      error?: never;
    }
  | {
      status: "success";
      data: Composition;
      isSuccess: true;
      error?: never;
    }
  | {
      status: "error";
      data?: never;
      isSuccess: false;
      error: unknown;
    };

const PENDING: State = { status: "pending", isSuccess: false };

export const useComposition = (url: string): State => {
  // The state is that of a URL: until the effect has run for a new URL, the
  // previous URL's result must not be returned (it would be shown, and its
  // events emitted, under the new URL)
  const [entry, setEntry] = useState<{ url: string; state: State }>({
    url,
    state: PENDING,
  });

  useEffect(() => {
    const setState = (state: State) => setEntry({ url, state });

    if (!url) {
      setState({
        status: "error",
        isSuccess: false,
        error: new Error("No composition URL provided"),
      });
      return;
    }

    const setSuccess = (data: Composition) =>
      setState({ status: "success", data, isSuccess: true });

    const cachedValue = cache.get(url);

    // If the cached value is already resolved, set it directly
    if (cachedValue && !(cachedValue instanceof Promise)) {
      setSuccess(cachedValue);
      return;
    }

    setState({
      status: "fetching",
      isSuccess: false,
    });

    // The URL can change before this query answers: its result is then
    // dropped, or a late answer would replace the current composition
    let isCurrent = true;

    // Run the query: it catches its errors into the state
    void (async function () {
      try {
        let data: Composition;

        // using cached promise
        if (cachedValue) {
          try {
            data = await cachedValue;
          } catch (fetchErr) {
            cache.delete(url);
            throw fetchErr;
          }
        } else {
          const promise = getComposition(url);
          cache.set(url, promise);

          try {
            data = await promise;
          } catch (fetchErr) {
            // Remove the rejected promise from cache so future
            // renders/navigations can retry instead of permanently failing.
            cache.delete(url);
            throw fetchErr;
          }
          cache.set(url, data);
        }

        if (isCurrent) {
          setSuccess(data);
        }
      } catch (err) {
        if (!isCurrent) {
          return;
        }

        setState({
          status: "error",
          isSuccess: false,
          error: err,
        });
      }
    })();

    return () => {
      isCurrent = false;
    };
  }, [url]);

  if (entry.url === url) {
    return entry.state;
  }

  // A composition already loaded is returned at once: going back to it
  // neither shows the loader nor remounts the player
  const cachedValue = cache.get(url);
  return cachedValue && !(cachedValue instanceof Promise)
    ? { status: "success", data: cachedValue, isSuccess: true }
    : PENDING;
};

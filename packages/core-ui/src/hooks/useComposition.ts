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

/** The composition of `url` if it has already loaded */
const getLoaded = (url: string): Composition | undefined => {
  const cachedValue = cache.get(url);
  return cachedValue instanceof Promise ? undefined : cachedValue;
};

/** The state to show for `url` before its query has run */
const initialState = (url: string): State => {
  const loaded = getLoaded(url);
  return loaded
    ? { status: "success", data: loaded, isSuccess: true }
    : PENDING;
};

export const useComposition = (url: string): State => {
  // The state is that of a URL: until the effect has run for a new URL, the
  // previous URL's result must not be returned (it would be shown, and its
  // events emitted, under the new URL). A composition already loaded is
  // returned at once: no loader shown for it
  const [entry, setEntry] = useState<{ url: string; state: State }>(() => ({
    url,
    state: initialState(url),
  }));

  useEffect(() => {
    // The URL can change before this query answers: its result is then
    // dropped, or a late answer would replace the current composition
    let isCurrent = true;
    const setState = (state: State) => {
      if (isCurrent) {
        setEntry({ url, state });
      }
    };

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

    // Already loaded: returned since the first render (initialState); kept as
    // it is, rather than set again (a new object: a render for nothing)
    if (cachedValue && !(cachedValue instanceof Promise)) {
      setEntry(prev =>
        prev.url === url && prev.state.data === cachedValue
          ? prev
          : {
              url,
              state: { status: "success", data: cachedValue, isSuccess: true },
            }
      );
      return;
    }

    setState({
      status: "fetching",
      isSuccess: false,
    });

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

        setSuccess(data);
      } catch (err) {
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

  return entry.url === url ? entry.state : initialState(url);
};

import { useSyncExternalStore } from "react";

/** Whether a media query matches now. `server` is the answer while there is no browser to ask. */
export function useMedia(query: string, server = false) {
  return useSyncExternalStore(
    (changed) => {
      const m = matchMedia(query);
      m.addEventListener("change", changed);
      return () => m.removeEventListener("change", changed);
    },
    () => matchMedia(query).matches,
    () => server,
  );
}

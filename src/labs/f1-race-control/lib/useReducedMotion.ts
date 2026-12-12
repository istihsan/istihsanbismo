import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const read = () => window.matchMedia(QUERY).matches;

/** Follows the system setting live, not only when a component mounts. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, read);
}

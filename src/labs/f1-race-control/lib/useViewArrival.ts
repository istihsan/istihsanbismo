import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Window scroll per history entry, so Back lands where the reader left. Memory only. */
const scrollByEntry = new Map<string, number>();

/**
 * A new view opens at the top with its heading focused; Back/Forward (POP)
 * returns to that entry's scroll and leaves focus alone. Keyed on the path
 * without the language segment, so a language swap or a search-param change
 * keeps the reader's place.
 */
export function useViewArrival(): void {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  const arrival = useRef({ key, pop: navigationType === "POP" });
  const view = pathname.split("/").filter(Boolean).slice(1).join("/");

  useLayoutEffect(() => {
    arrival.current = { key, pop: navigationType === "POP" };
  });

  // The layout's effects run after the page below has committed, so cached content has its height.
  useLayoutEffect(() => {
    const { key: entry, pop } = arrival.current;
    window.scrollTo({ top: (pop && scrollByEntry.get(entry)) || 0, behavior: "instant" });
    if (!pop) document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
  }, [view]);

  // Layout cleanup runs before the next view can clamp the window scroll.
  useLayoutEffect(() => {
    const save = () => scrollByEntry.set(key, window.scrollY);
    save();
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [key]);

  useLayoutEffect(() => () => window.scrollTo({ top: 0, behavior: "instant" }), []);
}

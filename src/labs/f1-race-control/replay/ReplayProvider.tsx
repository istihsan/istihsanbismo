import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import type { ReplayRange } from "../lib/replayRange.ts";
import { createReplayClock, type ReplayClock } from "./clock.ts";
import { ReplayContext } from "./ReplayContext.ts";

type ReplayProviderProps = { range: ReplayRange | null; children: ReactNode };

/**
 * Owns the workspace's one clock. It starts once a range is known, at the range start,
 * paused; the provider stays mounted throughout, so panels keep their state.
 */
export function ReplayProvider({ range, children }: ReplayProviderProps) {
  const [clock, setClock] = useState<ReplayClock | null>(() =>
    range ? createReplayClock(range.start, range.end) : null,
  );
  if (clock === null && range !== null) setClock(createReplayClock(range.start, range.end));

  // A layout effect, so the clock reads as attached before any child's query asks for data.
  useLayoutEffect(() => clock?.attach(), [clock]);

  const start = range?.start;
  const end = range?.end;
  useEffect(() => {
    if (clock && start !== undefined && end !== undefined) clock.setRange(start, end);
  }, [clock, start, end]);

  return <ReplayContext.Provider value={clock}>{children}</ReplayContext.Provider>;
}

import { useMemo } from "react";
import type { Session } from "../api/models.ts";
import { useLocationTail } from "../api/locationTail.ts";
import { useRaceControl, useSessionResults } from "../api/queries.ts";
import { effectiveReplayEnd, explicitFinish, locationSearch } from "../lib/replayEnd.ts";

/**
 * The shared replay end, once race control and a short location check can justify it.
 * Null while that evidence is still loading, or when the session has to keep its scheduled slot.
 * Every panel reads this through the one clock; none keeps a private end.
 */
export function useRecordedReplayEnd(session: Session, lapLastEnd: number | null): number | null {
  const control = useRaceControl(session.key);
  const results = useSessionResults(session.key);
  const hasResults = (results.data?.length ?? 0) > 0;
  const search = useMemo(
    () =>
      control.data
        ? locationSearch({
            messages: control.data,
            lapLastEnd,
            hasResults,
            scheduledEnd: session.end,
          })
        : null,
    [control.data, lapLastEnd, hasResults, session.end],
  );
  const tail = useLocationTail(session.key, search?.from ?? null, search?.until ?? null);

  return useMemo(() => {
    if (!control.data) return null;
    if (search && tail.data === undefined && !tail.isError) return null;
    return effectiveReplayEnd({
      finish: explicitFinish(control.data),
      lapLastEnd,
      locationLast: tail.data?.last ?? null,
      locationSettled: tail.isError ? false : (tail.data?.settled ?? false),
      hasResults,
      scheduledEnd: session.end,
    });
  }, [control.data, search, tail.data, tail.isError, lapLastEnd, hasResults, session.end]);
}

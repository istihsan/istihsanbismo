import { type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CHUNK_MS, locationQuery, PREFETCH_MAX, windowStartOf, windowWanted } from "../api/location.ts";
import type { LocationChunk } from "../api/modelsReplay.ts";
import { f1Keys } from "../api/queries.ts";
import { SupersededRequest } from "../api/throttle.ts";
import { type RetryState, useRetry } from "../lib/queryStatus.ts";
import type { TimeSpan } from "../lib/timelineMarks.ts";
import type { ReplayClock } from "./clock.ts";
import { useReplayState } from "./ReplayContext.ts";

/** A jump or a drag asks for its window only once the position stops changing this long. */
const SEEK_SETTLE_MS = 300;
/** At this speed a window lasts six seconds, so two are fetched ahead. */
const DEEP_PREFETCH_SPEED = 5;

export type LocationFeed = {
  current: UseQueryResult<LocationChunk>;
  /** The window at replay time is settling or loading. */
  loading: boolean;
  /** The current window failed; a superseded request is not a failure. */
  failed: boolean;
  retry: RetryState;
  /** Cached windows around `time`, in time order. Cheap enough to call every frame. */
  chunksAt: (time: number) => (LocationChunk | undefined)[];
};

/** Playback rolling into the next window applies at once; any other change waits to settle. */
function useSettledWindow(windowStart: number, playing: boolean): number {
  const [settled, setSettled] = useState(windowStart);
  const rolledOn = playing && windowStart === settled + CHUNK_MS;
  if (rolledOn) setSettled(windowStart);

  useEffect(() => {
    if (windowStart === settled) return;
    const timer = setTimeout(() => setSettled(windowStart), SEEK_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [windowStart, settled]);

  return rolledOn ? windowStart : settled;
}

/**
 * Car positions for the replay, one window at a time: the current window first, then one
 * or two ahead while playing. Playback holds while the current window loads and resumes
 * when it lands. Nothing is requested per frame, and the whole session is never loaded.
 */
export function useLocationFeed(
  sessionKey: number,
  clock: ReplayClock | null,
  enabled: boolean,
  end: number,
): LocationFeed {
  const client = useQueryClient();
  const state = useReplayState();
  const active = enabled && clock !== null && state !== null;
  const playing = state?.playing ?? false;
  const windowStart = windowStartOf(state?.time ?? 0);
  const settled = useSettledWindow(windowStart, playing);
  const depth = (state?.speed ?? 1) >= DEEP_PREFETCH_SPEED ? PREFETCH_MAX : 1;

  // Read when the throttle reaches the request, against the clock's exact time. A session
  // the reader has left wants nothing, so its queued windows never reach the network.
  const wanted = useCallback(
    (start: number) => () =>
      clock !== null && clock.isAttached() && windowWanted(start, clock.getTime()),
    [clock],
  );

  const current = useQuery(
    locationQuery(active ? sessionKey : null, settled, {
      priority: "now",
      stillWanted: wanted(settled),
    }),
  );
  const retry = useRetry(current);
  const superseded = current.error instanceof SupersededRequest;
  // Stays true through a manual retry, so the Retry button keeps focus until it settles.
  const failed = retry.failed && !(retry.error instanceof SupersededRequest);
  const { refetch } = current;
  const loaded = current.isSuccess;

  // Dropped while queued, but wanted again: the replay came back to this window.
  useEffect(() => {
    if (superseded && wanted(settled)()) void refetch();
  }, [superseded, wanted, settled, refetch]);

  useEffect(() => {
    if (!active || !playing || !loaded) return;
    for (let step = 1; step <= depth; step += 1) {
      const start = settled + step * CHUNK_MS;
      if (start >= end) break;
      void client.prefetchQuery(
        locationQuery(sessionKey, start, { priority: "prefetch", stillWanted: wanted(start) }),
      );
    }
  }, [active, playing, loaded, settled, depth, end, sessionKey, client, wanted]);

  // An empty window is data: playback continues and the map says positions are unavailable.
  const loading = active && !failed && (settled !== windowStart || !loaded);
  const waiting = loading && playing;
  useEffect(() => {
    clock?.setBuffering(waiting);
  }, [clock, waiting]);

  useEffect(() => {
    if (failed && playing) clock?.pauseFor("error");
  }, [clock, failed, playing]);

  useEffect(() => () => clock?.setBuffering(false), [clock]);

  const chunksAt = useCallback(
    (time: number) => {
      const start = windowStartOf(time);
      return [start - CHUNK_MS, start, start + CHUNK_MS].map((window) =>
        client.getQueryData<LocationChunk>(f1Keys.location(sessionKey, window)),
      );
    },
    [client, sessionKey],
  );

  return { current, loading, failed, retry, chunksAt };
}

/** Cached windows that hold car positions, merged into spans, for the timeline's loaded band. */
export function useLoadedWindows(sessionKey: number): TimeSpan[] {
  const cache = useQueryClient().getQueryCache();
  const subscribe = useCallback((listener: () => void) => cache.subscribe(listener), [cache]);
  // A string, so the snapshot stays equal while the set of windows doesn't change.
  const read = useCallback(
    () =>
      cache
        .findAll({ queryKey: f1Keys.locations(sessionKey) })
        .flatMap((query) => {
          const chunk = query.state.data as LocationChunk | undefined;
          return chunk && chunk.tracks.size > 0 ? [chunk.start] : [];
        })
        .sort((a, b) => a - b)
        .join(","),
    [cache, sessionKey],
  );
  const loaded = useSyncExternalStore(subscribe, read);
  return useMemo(() => {
    const spans: TimeSpan[] = [];
    for (const start of loaded ? loaded.split(",").map(Number) : []) {
      const last = spans[spans.length - 1];
      if (last && last.end === start) last.end = start + CHUNK_MS;
      else spans.push({ start, end: start + CHUNK_MS });
    }
    return spans;
  }, [loaded]);
}

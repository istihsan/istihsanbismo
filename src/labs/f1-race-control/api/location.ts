import { queryOptions, skipToken } from "@tanstack/react-query";
import { type ReferenceLap, traceIsUsable } from "../lib/referenceLap.ts";
import { retryOnce } from "../queryClient.ts";
import { OpenF1Error, openF1Get } from "./client.ts";
import type { LocationChunk, ReferenceTrace } from "./modelsReplay.ts";
import { toLocationChunk, toTrace } from "./normalizeLocation.ts";
import { f1Keys } from "./queries.ts";
import type { Priority } from "./throttle.ts";

/**
 * Car positions arrive in one-minute windows aligned to whole UTC minutes, so every
 * window's query string is exact to the second. About 600 KB each; never the whole session.
 */
export const CHUNK_MS = 60_000;
/** How many windows past the current one a prefetch may reach. */
export const PREFETCH_MAX = 2;
const WINDOW_GC_MS = 3 * 60_000;
const WINDOW_TIMEOUT_MS = 30_000;

export function windowStartOf(time: number): number {
  return Math.floor(time / CHUNK_MS) * CHUNK_MS;
}

/** The current window at `time`, or one a prefetch could still use. */
export function windowWanted(windowStart: number, time: number): boolean {
  const current = windowStartOf(time);
  return windowStart >= current && windowStart <= current + PREFETCH_MAX * CHUNK_MS;
}

type WindowRequest = { priority: Priority; stillWanted: () => boolean };

/**
 * The query function never reads TanStack's AbortSignal: once read, losing the last observer
 * cancels the request and discards its answer, which still costs one request of the budget.
 * A queued window nobody wants is dropped by the throttle instead; one already sent lands in the cache.
 */
export function locationQuery(
  sessionKey: number | null,
  windowStart: number,
  request: WindowRequest,
) {
  return queryOptions<LocationChunk>({
    queryKey: f1Keys.location(sessionKey, windowStart),
    queryFn:
      sessionKey === null
        ? skipToken
        : () =>
            openF1Get(
              "location",
              { session_key: sessionKey },
              {
                window: { from: windowStart, to: windowStart + CHUNK_MS },
                priority: request.priority,
                stillWanted: request.stillWanted,
                timeoutMs: WINDOW_TIMEOUT_MS,
              },
            ).then((raw) => toLocationChunk(raw, windowStart, windowStart + CHUNK_MS)),
    staleTime: Infinity,
    gcTime: WINDOW_GC_MS,
    structuralSharing: false,
    retry: retryOnce,
  });
}

/** Tries each candidate lap in turn; one with too few samples gives way to the next. */
async function fetchReferenceTrace(
  sessionKey: number,
  laps: ReferenceLap[],
  stillWanted: () => boolean,
): Promise<ReferenceTrace> {
  for (const lap of laps) {
    const end = lap.start + lap.duration * 1000;
    const raw = await openF1Get(
      "location",
      { session_key: sessionKey, driver_number: lap.driverNumber },
      // The query string is cut to whole seconds; the extra second keeps the lap's last samples.
      { window: { from: lap.start, to: end + 1000 }, stillWanted, priority: "now" },
    );
    const points = toTrace(raw, lap.start, end);
    if (traceIsUsable(points, lap.duration)) {
      return { driverNumber: lap.driverNumber, lapNumber: lap.lapNumber, points };
    }
  }
  throw new OpenF1Error("invalid-response");
}

/** `stillWanted` drops a queued candidate once the reader has left the session. */
export function referenceTraceQuery(
  sessionKey: number,
  laps: ReferenceLap[],
  stillWanted: () => boolean,
) {
  return queryOptions<ReferenceTrace>({
    queryKey: f1Keys.referenceTrace(
      sessionKey,
      laps.map((lap) => `${lap.driverNumber}/${lap.lapNumber}`).join(","),
    ),
    queryFn:
      laps.length === 0 ? skipToken : () => fetchReferenceTrace(sessionKey, laps, stillWanted),
    retry: retryOnce,
  });
}

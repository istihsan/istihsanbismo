import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { retryOnce } from "../queryClient.ts";
import { openF1Get } from "./client.ts";
import { CHUNK_MS, windowStartOf } from "./location.ts";
import type { LocationChunk } from "./modelsReplay.ts";
import { toLocationChunk } from "./normalizeLocation.ts";
import { f1Keys } from "./queries.ts";

/** Enough for a binary search of a half-hour tail, with a second read to confirm each quiet minute. */
const MAX_READS = 16;
const WINDOW_TIMEOUT_MS = 30_000;

export type LocationTail = {
  /** Latest sample in the last active minute. Null when the hint minute itself was empty. */
  last: number | null;
  /** False when the search horizon was still full of cars, so it is not an end. */
  settled: boolean;
};

function chunkLatest(chunk: LocationChunk): number | null {
  let latest: number | null = null;
  for (const track of chunk.tracks.values()) {
    const time = track.times[track.times.length - 1];
    if (time !== undefined && (latest === null || time > latest)) latest = time;
  }
  return latest;
}

class TailBudget extends Error {
  constructor() {
    super("location tail search stopped");
    this.name = "TailBudget";
  }
}

/**
 * Finds the last location sample between `from` and `until` without walking every minute.
 * One empty minute is not the end: the next minute must be empty too. The windows are the
 * same ones playback uses, so a later seek of the finish does not fetch them again.
 */
export async function probeLocationTail(
  sessionKey: number,
  from: number,
  until: number,
  remember: (chunk: LocationChunk) => void,
): Promise<LocationTail> {
  const cache = new Map<number, number | null>();
  let reads = 0;

  async function read(minute: number): Promise<number | null> {
    const hit = cache.get(minute);
    if (hit !== undefined) return hit;
    if (reads >= MAX_READS) throw new TailBudget();
    reads += 1;
    const raw = await openF1Get(
      "location",
      { session_key: sessionKey },
      {
        window: { from: minute, to: minute + CHUNK_MS },
        priority: "normal",
        timeoutMs: WINDOW_TIMEOUT_MS,
      },
    );
    const chunk = toLocationChunk(raw, minute, minute + CHUNK_MS);
    remember(chunk);
    const last = chunkLatest(chunk);
    cache.set(minute, last);
    return last;
  }

  /** Data, a one-minute hole with data after it, or two quiet minutes. */
  async function classify(minute: number): Promise<{ at: number; last: number } | null> {
    const sample = await read(minute);
    if (sample !== null) return { at: minute, last: sample };
    const next = await read(minute + CHUNK_MS);
    if (next !== null) return { at: minute + CHUNK_MS, last: next };
    return null;
  }

  const start = windowStartOf(from);
  let hi = windowStartOf(until);
  if (hi <= start) hi = start + CHUNK_MS;

  let best: number | null = null;
  try {
    const first = await read(start);
    if (first === null) return { last: null, settled: true };

    let lo = start;
    best = first;
    let quiet = false;
    while (hi - lo > CHUNK_MS) {
      const mid = lo + Math.floor((hi - lo) / CHUNK_MS / 2) * CHUNK_MS;
      if (mid <= lo) break;
      const span = await classify(mid);
      if (span === null) {
        quiet = true;
        hi = mid;
      } else {
        lo = span.at;
        best = span.last;
      }
    }
    return { last: best, settled: quiet };
  } catch (error) {
    if (error instanceof TailBudget) return { last: best, settled: false };
    throw error;
  }
}

/** A few windows around the expected finish. Idle until both bounds are known. */
export function useLocationTail(sessionKey: number | null, from: number | null, until: number | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: f1Keys.locationTail(sessionKey, from, until),
    queryFn:
      sessionKey === null || from === null || until === null
        ? skipToken
        : () =>
            probeLocationTail(sessionKey, from, until, (chunk) => {
              client.setQueryData(f1Keys.location(sessionKey, chunk.start), chunk);
            }),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: retryOnce,
  });
}

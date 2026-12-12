import type { TrackPoint } from "../api/modelsReplay.ts";
import type { LapIndex } from "./lapIndex.ts";
import type { ReplayRange } from "./replayRange.ts";

/** A lap clean enough to trace the circuit from. UTC milliseconds and seconds. */
export type ReferenceLap = { driverNumber: number; lapNumber: number; start: number; duration: number };

const MAX_CANDIDATES = 3;
const MIN_DURATION_S = 30;
/** Laps slower than this share of the fastest likely ran behind a safety car or off line. */
const SLOWEST_SHARE = 1.07;
/** Samples arrive about four a second; half that still follows every corner. */
const MIN_SAMPLES_PER_SECOND = 2;

/** Fastest first: timed, not out of the pits, not the opening lap, inside the replay. */
export function chooseReferenceLaps(index: LapIndex, range: ReplayRange): ReferenceLap[] {
  const laps: ReferenceLap[] = [];
  for (const list of index.byDriver.values()) {
    for (const lap of list) {
      const { start, duration, lapNumber } = lap;
      if (start === null || duration === null || lapNumber === null) continue;
      if (lap.pitOut || lapNumber < 2 || duration < MIN_DURATION_S) continue;
      if (start < range.start || start > range.end) continue;
      laps.push({ driverNumber: lap.driverNumber, lapNumber, start, duration });
    }
  }
  if (laps.length === 0) return [];
  const fastest = Math.min(...laps.map((lap) => lap.duration));
  return laps
    .filter((lap) => lap.duration <= fastest * SLOWEST_SHARE)
    .sort((a, b) => a.duration - b.duration)
    .slice(0, MAX_CANDIDATES);
}

export function traceIsUsable(points: TrackPoint[], duration: number): boolean {
  return points.length >= MIN_SAMPLES_PER_SECOND * duration;
}

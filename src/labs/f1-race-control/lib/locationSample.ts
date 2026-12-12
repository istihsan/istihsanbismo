import type { LocationChunk, LocationTrack, TrackPoint } from "../api/modelsReplay.ts";
import { lastAtOrBefore } from "./timeIndex.ts";

/**
 * Where a car is at a replay moment, from its recorded samples only: linear between two
 * close samples, the last one held briefly, never extrapolated. Measured sample gaps run
 * 140–880 ms.
 */
const MAX_INTERPOLATION_GAP_MS = 2000;
const STALE_LIMIT_MS = 4000;
const EDGE_TOLERANCE_MS = 1000;
/** The first real fix can arrive well after the scheduled start. Hold it so the map is not blank. */
const OPENING_HOLD_MS = 60_000;
const TRAIL_MS = 3000;
/** Markers closer than this on screen overlap (about 1.6 × the marker radius). */
export const OVERLAP_PX = 11;

/** "held": a recorded sample shown as is, because none brackets the moment closely enough. */
export type Sample = { x: number; y: number; state: "live" | "held" };

type Found = { time: number; x: number; y: number; first: boolean };

function found(track: LocationTrack, index: number, first: boolean): Found {
  return { time: track.times[index], x: track.x[index], y: track.y[index], first };
}

/** `chunks` in time order; neighbouring windows let a car's path run across their boundary. */
export function sampleAt(
  chunks: readonly (LocationChunk | undefined)[],
  driver: number,
  time: number,
): Sample | null {
  let previous: Found | null = null;
  let next: Found | null = null;
  for (const chunk of chunks) {
    const track = chunk?.tracks.get(driver);
    if (!track) continue;
    const index = lastAtOrBefore(track.times, time);
    if (index >= 0) previous = found(track, index, false);
    if (next === null && index + 1 < track.times.length) next = found(track, index + 1, index < 0);
  }
  if (previous && next && next.time - previous.time <= MAX_INTERPOLATION_GAP_MS) {
    const share = (time - previous.time) / (next.time - previous.time);
    return {
      x: previous.x + (next.x - previous.x) * share,
      y: previous.y + (next.y - previous.y) * share,
      state: "live",
    };
  }
  if (previous && time - previous.time <= STALE_LIMIT_MS) {
    return { x: previous.x, y: previous.y, state: previous.time === time ? "live" : "held" };
  }
  if (next && next.time - time <= EDGE_TOLERANCE_MS) return { x: next.x, y: next.y, state: "held" };
  if (previous === null && next?.first && next.time - time <= OPENING_HOLD_MS) {
    return { x: next.x, y: next.y, state: "held" };
  }
  return null;
}

/**
 * The selected car's recorded path over the last TRAIL_MS, ending at its current point.
 * A gap wider than MAX_INTERPOLATION_GAP_MS ends the trail, so it never bridges missing data.
 */
export function trailOf(
  chunks: readonly (LocationChunk | undefined)[],
  driver: number,
  time: number,
): TrackPoint[] {
  const now = sampleAt(chunks, driver, time);
  if (now === null || now.state !== "live") return [];
  const points: TrackPoint[] = [[now.x, now.y]];
  let newer = time;
  for (let chunk = chunks.length - 1; chunk >= 0; chunk -= 1) {
    const track = chunks[chunk]?.tracks.get(driver);
    if (!track) continue;
    for (let index = lastAtOrBefore(track.times, time); index >= 0; index -= 1) {
      const at = track.times[index];
      if (time - at > TRAIL_MS || newer - at > MAX_INTERPOLATION_GAP_MS) return points.reverse();
      points.push([track.x[index], track.y[index]]);
      newer = at;
    }
  }
  return points.reverse();
}

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Dark or light text on a `#RRGGBB` fill, by relative luminance. */
export function readableOn(hex: string): "dark" | "light" {
  const [r, g, b] = [1, 3, 5].map((start) => linear(parseInt(hex.slice(start, start + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "dark" : "light";
}

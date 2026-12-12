import type { LocationChunk, LocationTrack, TrackPoint } from "./modelsReplay.ts";
import { finite, instant, isRecord, positiveInt } from "./normalize.ts";

type Sample = { driverNumber: number; time: number; x: number; y: number };

/** Unreadable samples are dropped one by one; a few bad records never stop the replay. */
function toSample(raw: unknown): Sample | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  const date = instant(raw.date);
  const x = finite(raw.x);
  const y = finite(raw.y);
  if (driverNumber === null || date === null || x === null || y === null) return null;
  // An exact origin reads as no signal: measured heights sit far below 0 in this frame.
  if (x === 0 && y === 0 && (finite(raw.z) ?? 0) === 0) return null;
  return { driverNumber, time: Date.parse(date), x, y };
}

function samples(raw: unknown[]): Sample[] {
  return raw
    .map(toSample)
    .filter((sample): sample is Sample => sample !== null)
    .sort((a, b) => a.time - b.time);
}

function pointKey(sample: Sample): string {
  return `${sample.x}\0${sample.y}`;
}

/**
 * Shanghai 2026 parks every car on one shared coordinate before a real fix arrives, and that
 * point sits outside the circuit drawing. A point that is the first sample for most of the
 * field is that placeholder, not a grid. Real cars are not on one exact coordinate.
 */
function withoutSharedFix(list: Sample[]): Sample[] {
  const first = new Map<number, string>();
  for (const sample of list) {
    if (!first.has(sample.driverNumber)) first.set(sample.driverNumber, pointKey(sample));
  }
  if (first.size < 6) return list;
  const counts = new Map<string, number>();
  for (const point of first.values()) counts.set(point, (counts.get(point) ?? 0) + 1);
  let shared = "";
  let count = 0;
  for (const [point, n] of counts) {
    if (n > count) {
      shared = point;
      count = n;
    }
  }
  if (count < first.size / 2) return list;
  return list.filter((sample) => pointKey(sample) !== shared);
}

function toTrack(list: Sample[]): LocationTrack {
  // Sorted and stable, so of two samples at one time the later record is kept.
  const kept = list.filter((sample, index) => list[index + 1]?.time !== sample.time);
  return {
    times: Float64Array.from(kept, (sample) => sample.time),
    x: Float32Array.from(kept, (sample) => sample.x),
    y: Float32Array.from(kept, (sample) => sample.y),
  };
}

/** Samples with `start ≤ t < end`, grouped by car. An empty window is valid, not an error. */
export function toLocationChunk(raw: unknown[], start: number, end: number): LocationChunk {
  const byDriver = new Map<number, Sample[]>();
  for (const sample of withoutSharedFix(samples(raw))) {
    if (sample.time < start || sample.time >= end) continue;
    const list = byDriver.get(sample.driverNumber);
    if (list) list.push(sample);
    else byDriver.set(sample.driverNumber, [sample]);
  }
  const tracks = new Map<number, LocationTrack>();
  for (const [driverNumber, list] of byDriver) tracks.set(driverNumber, toTrack(list));
  return { start, end, tracks };
}

/** One car's path between two instants (UTC milliseconds), in time order. */
export function toTrace(raw: unknown[], from: number, to: number): TrackPoint[] {
  return samples(raw)
    .filter((sample) => sample.time >= from && sample.time <= to)
    .map((sample) => [sample.x, sample.y]);
}

import type { CarSample } from "../api/normalizeTelemetry.ts";
import type { Stint } from "../api/models.ts";
import type { Lap } from "../api/modelsReplay.ts";

/** Query a little wide of the lap, then trim. OpenF1 cuts the filter to whole seconds. */
const MARGIN_MS = 2_000;
const QUERY_TAIL_MS = 3_000;
/** A lap with no following start and no duration is not given a made-up length past this. */
const OPEN_LAP_MS = 150_000;
/** Samples further apart than this are not joined. About four missed readings at 3.7 Hz. */
export const GAP_MS = 1_000;

export type DrsKind = "off" | "eligible" | "on" | "unknown";

export type LapWindow = {
  lapNumber: number;
  /** Approximate `date_start`. */
  from: number;
  to: number;
  /** True when the end is not the next recorded lap start. */
  approximateEnd: boolean;
  queryFrom: number;
  queryTo: number;
};

/** 0 and 1 are off. 8 is eligible, not open. 10, 12 and 14 are on. Anything else stays unknown. */
export function drsKind(code: number | null): DrsKind | null {
  if (code === null) return null;
  if (code === 0 || code === 1) return "off";
  if (code === 8) return "eligible";
  if (code === 10 || code === 12 || code === 14) return "on";
  return "unknown";
}

/** Pressed only at 100. Any other non-zero value stays unclassified. */
export function brakeKind(value: number | null): "on" | "off" | "unknown" | null {
  if (value === null) return null;
  if (value === 100) return "on";
  if (value === 0) return "off";
  return "unknown";
}

/**
 * The selected car's own lap, from its approximate start to the next later start.
 * A missing next start falls back to the recorded duration, and says so.
 */
export function windowForLap(laps: Lap[], lapNumber: number): LapWindow | null {
  const lap = laps.find((item) => item.lapNumber === lapNumber);
  if (!lap || lap.start === null) return null;
  const following = laps.find(
    (item) =>
      item.lapNumber !== null &&
      item.lapNumber > lapNumber &&
      item.start !== null &&
      item.start > lap.start!,
  );
  let to = following?.start ?? null;
  let approximateEnd = false;
  if (to === null && lap.duration !== null) {
    to = lap.start + lap.duration * 1000;
    approximateEnd = true;
  }
  if (to === null) {
    to = lap.start + OPEN_LAP_MS;
    approximateEnd = true;
  }
  return {
    lapNumber,
    from: lap.start,
    to,
    approximateEnd,
    queryFrom: lap.start - MARGIN_MS,
    queryTo: to + QUERY_TAIL_MS,
  };
}

/** Samples inside the lap window. The query margin is not drawn. */
export function samplesInLap(samples: CarSample[], window: LapWindow): CarSample[] {
  return samples.filter((sample) => sample.time >= window.from && sample.time < window.to);
}

/** 0 at the approximate start, 1 at the window end. Not a claim about track position. */
export function lapProgress(time: number, window: LapWindow): number {
  const span = window.to - window.from;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (time - window.from) / span));
}

/** Latest sample at or before `time`. A future sample is never returned. */
export function sampleAt(samples: CarSample[], time: number): CarSample | null {
  let found: CarSample | null = null;
  for (const sample of samples) {
    if (sample.time > time) break;
    found = sample;
  }
  return found;
}

/**
 * The latest sample at or before `time`, dropped once it falls more than `maxGap` behind.
 * A held value does not stay on screen through a telemetry hole.
 */
export function heldSample(samples: CarSample[], time: number, maxGap = GAP_MS): CarSample | null {
  const found = sampleAt(samples, time);
  if (!found || time - found.time > maxGap) return null;
  return found;
}

/**
 * A trace position at `time`. Continuous channels may blend the two nearest samples
 * when they sit inside one gap. Gear and other stepped channels keep the last value.
 * Nothing is invented across a hole or from a future sample.
 */
export function traceValue(
  samples: CarSample[],
  time: number,
  read: (sample: CarSample) => number | null,
  mode: "lerp" | "step",
): number | null {
  let previous: CarSample | null = null;
  let next: CarSample | null = null;
  for (const sample of samples) {
    if (read(sample) === null) continue;
    if (sample.time <= time) previous = sample;
    else {
      next = sample;
      break;
    }
  }
  if (!previous) return null;
  const value = read(previous);
  if (value === null || time - previous.time > GAP_MS) return null;
  if (mode === "step" || !next) return value;
  const nextValue = read(next);
  const span = next.time - previous.time;
  if (nextValue === null || span <= 0 || span > GAP_MS) return value;
  return value + (nextValue - value) * ((time - previous.time) / span);
}

/** Nearest recorded sample to a lap-progress fraction. Does not invent a value between samples. */
export function sampleAtProgress(samples: CarSample[], window: LapWindow, progress: number): CarSample | null {
  if (samples.length === 0) return null;
  const target = window.from + (window.to - window.from) * progress;
  let best = samples[0];
  let bestGap = Math.abs(best.time - target);
  for (let index = 1; index < samples.length; index += 1) {
    const gap = Math.abs(samples[index].time - target);
    if (gap < bestGap) {
      best = samples[index];
      bestGap = gap;
    }
  }
  return bestGap > GAP_MS ? null : best;
}

/** Prefer a normal lap. A pit-out lap is used only when the driver has no other timed lap. */
export function preferredLap(laps: Lap[], around: number | null): number | null {
  const numbered = laps.filter((lap) => lap.lapNumber !== null);
  const normal = numbered.filter((lap) => !lap.pitOut);
  const pool = normal.length > 0 ? normal : numbered;
  if (pool.length === 0) return null;
  if (around !== null) {
    const exact = pool.find((lap) => lap.lapNumber === around);
    if (exact?.lapNumber != null) return exact.lapNumber;
    const earlier = [...pool].reverse().find((lap) => (lap.lapNumber ?? 0) <= around);
    if (earlier?.lapNumber != null) return earlier.lapNumber;
  }
  return pool[pool.length - 1]?.lapNumber ?? null;
}

export function stintForLap(stints: Stint[] | undefined, driver: number, lap: number): Stint | null {
  return (
    stints?.find(
      (stint) => stint.driverNumber === driver && lap >= stint.lapStart && lap <= stint.lapEnd,
    ) ?? null
  );
}

/** Lower wins a time. Higher wins a speed. Null when either side is missing — no invented delta. */
export function split(
  a: number | null,
  b: number | null,
  lowerIsBetter: boolean,
): { leader: "a" | "b"; gap: number } | null {
  if (a === null || b === null || a === b) return null;
  const aBetter = lowerIsBetter ? a < b : a > b;
  return { leader: aBetter ? "a" : "b", gap: Math.abs(a - b) };
}

/** Team colours can be too dark for a trace on graphite. Lift those toward the warm text colour. */
export function traceColour(hex: string | null): string | null {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const [red, green, blue] = channels;
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  if (luminance >= 0.45) return hex;
  const lift = (channel: number) => Math.round(channel + (0xe9 - channel) * 0.65);
  return `#${channels.map((channel) => lift(channel).toString(16).padStart(2, "0")).join("")}`;
}

import { toSeries } from "../lib/timeIndex.ts";
import type { ClassificationEntry, IntervalRecord, PositionRecord, TimingGap } from "./models.ts";
import type { Lap, TimeSeries } from "./modelsReplay.ts";
import { compact, count, finite, instant, isRecord, positiveInt, seconds, text } from "./normalize.ts";

/** Gaps keep OpenF1's lap notes ("+1 LAP") verbatim; the leader's gap is a real 0. */
function timingGap(value: unknown): TimingGap {
  const number = finite(value);
  if (number !== null) return number >= 0 ? number : null;
  return text(value);
}

function perPhase<T>(value: unknown, parse: (item: unknown) => T): T[] {
  return Array.isArray(value) ? value.map(parse) : [parse(value)];
}

function toPositionRecord(raw: unknown): PositionRecord | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  const position = positiveInt(raw.position);
  const date = instant(raw.date);
  if (driverNumber === null || position === null || date === null) return null;
  return { driverNumber, position, date };
}

function toIntervalRecord(raw: unknown): IntervalRecord | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  const date = instant(raw.date);
  if (driverNumber === null || date === null) return null;
  return {
    driverNumber,
    interval: timingGap(raw.interval),
    gapToLeader: timingGap(raw.gap_to_leader),
    date,
  };
}

function nonNegative(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number >= 0 ? number : null;
}

function toLap(raw: unknown): Lap | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  if (driverNumber === null) return null;
  const start = instant(raw.date_start);
  return {
    driverNumber,
    lapNumber: positiveInt(raw.lap_number),
    start: start === null ? null : Date.parse(start),
    duration: seconds(raw.lap_duration),
    pitOut: raw.is_pit_out_lap === true,
    sector1: seconds(raw.duration_sector_1),
    sector2: seconds(raw.duration_sector_2),
    sector3: seconds(raw.duration_sector_3),
    speedI1: nonNegative(raw.i1_speed),
    speedI2: nonNegative(raw.i2_speed),
    speedTrap: nonNegative(raw.st_speed),
  };
}

function toClassificationEntry(raw: unknown): ClassificationEntry | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  if (driverNumber === null) return null;
  return {
    driverNumber,
    position: positiveInt(raw.position),
    laps: count(raw.number_of_laps),
    durations: perPhase(raw.duration, seconds),
    gaps: perPhase(raw.gap_to_leader, timingGap),
    dnf: raw.dnf === true,
    dns: raw.dns === true,
    dsq: raw.dsq === true,
  };
}

/** Every record, per car and in time order, so the replay can read any moment. */
export function toPositionSeries(raw: unknown[]): TimeSeries<PositionRecord> {
  return toSeries(compact(raw, toPositionRecord));
}

export function toIntervalSeries(raw: unknown[]): TimeSeries<IntervalRecord> {
  return toSeries(compact(raw, toIntervalRecord));
}

/** By car, then lap; laps without a number go last. */
export function toLaps(raw: unknown[]): Lap[] {
  return compact(raw, toLap).sort(
    (a, b) =>
      a.driverNumber - b.driverNumber ||
      comparePositions(a.lapNumber, b.lapNumber),
  );
}

/** Ascending, with no position last. */
export function comparePositions(a: number | null, b: number | null): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return a - b;
}

/** Classified positions first; the stable sort keeps OpenF1's order for the rest. */
export function toClassification(raw: unknown[]): ClassificationEntry[] {
  return compact(raw, toClassificationEntry).sort((a, b) => comparePositions(a.position, b.position));
}

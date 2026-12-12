import { compact, finite, instant, isRecord } from "./normalize.ts";

/** One car-data sample. Null fields are gaps, not zeroes. */
export type CarSample = {
  /** UTC milliseconds. */
  time: number;
  /** km/h */
  speed: number | null;
  /** 0–100. Values outside that range are dropped. */
  throttle: number | null;
  /** Raw pedal value. OpenF1 sends 0 or 100, not pressure. */
  brake: number | null;
  rpm: number | null;
  /** 0 is neutral. Only 0–8 are kept. */
  gear: number | null;
  /** Raw DRS code, including undocumented values. */
  drs: number | null;
};

function nonNegative(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number >= 0 ? number : null;
}

function percent(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number >= 0 && number <= 100 ? number : null;
}

function gear(value: unknown): number | null {
  const number = finite(value);
  if (number === null || !Number.isInteger(number) || number < 0 || number > 8) return null;
  return number;
}

function drs(value: unknown): number | null {
  const number = finite(value);
  if (number === null || !Number.isInteger(number) || number < 0) return null;
  return number;
}

function toSample(raw: unknown): CarSample | null {
  if (!isRecord(raw)) return null;
  const date = instant(raw.date);
  if (date === null) return null;
  return {
    time: Date.parse(date),
    speed: nonNegative(raw.speed),
    throttle: percent(raw.throttle),
    brake: finite(raw.brake),
    rpm: nonNegative(raw.rpm),
    gear: gear(raw.n_gear),
    drs: drs(raw.drs),
  };
}

/** Chronological. Samples without a timestamp are dropped, not invented. */
export function toCarSamples(raw: unknown[]): CarSample[] {
  return compact(raw, toSample).sort((a, b) => a.time - b.time);
}

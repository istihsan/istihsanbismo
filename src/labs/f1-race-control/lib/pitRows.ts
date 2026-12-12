import type { ClassificationEntry, Driver, PitStop, PositionRecord, Stint } from "../api/models.ts";
import { completedLapsOf, currentLapOf, type LapIndex, retirementTimeOf } from "./lapIndex.ts";

export type PitSegment = {
  start: number;
  end: number;
  compound: string | null;
  /** The closing laps of a driver OpenF1 marked DNF. */
  dnfCap: boolean;
};

export type PitRow = {
  driverNumber: number;
  name: string;
  laps: number;
  segments: PitSegment[];
  stops: { stop: PitStop; lap: number }[];
};

export type PitChart = {
  rows: PitRow[];
  /** The whole session's lap count, so the axis holds still while bars grow. */
  maxLap: number;
  compounds: string[];
  hasDnf: boolean;
  /** Stops made by the replay time. */
  shownStops: number;
};

/** The moment the chart shows. */
export type PitMoment = {
  /** UTC milliseconds; Infinity without a replay. */
  time: number;
  /** Null without lap data: stints then show the whole session. */
  lapIndex: LapIndex | null;
  /** Each car's position record at `time`. */
  positions: PositionRecord[];
};

/**
 * A stop counts as made once the car leaves the pit lane, so its durations never show early.
 * The replay rail and the jump list still place it at the recorded date, the lane entry.
 */
export function pitCompletedAt(stop: PitStop): number {
  return Date.parse(stop.date) + (stop.laneDuration ?? 0) * 1000;
}

function surname(driver: Driver | undefined, number: number): string {
  const full = driver?.fullName.trim();
  if (!full) return driver?.acronym ?? String(number);
  return (full.split(/\s+/).pop() ?? String(number)).toUpperCase();
}

function groupBy<T>(items: T[], key: (item: T) => number): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const id = key(item);
    const list = groups.get(id);
    if (list) list.push(item);
    else groups.set(id, [item]);
  }
  return groups;
}

/**
 * One row per car that has stopped or started a stint by the replay time, in running order
 * at that time. Stints end at each car's current lap; only completed stops show. The official
 * classification only decides the DNF hatch, once the car's last lap has ended.
 */
export function buildPitRows(
  stops: PitStop[],
  stints: Stint[] | undefined,
  drivers: Map<number, Driver>,
  classification: ClassificationEntry[] | undefined,
  at: PitMoment,
): PitChart {
  const index = at.time === Infinity ? null : at.lapIndex;
  const done = stops.filter((stop) => pitCompletedAt(stop) <= at.time);
  const byClass = new Map((classification ?? []).map((entry) => [entry.driverNumber, entry]));
  const byPosition = new Map(at.positions.map((entry) => [entry.driverNumber, entry.position]));
  const stintsByDriver = groupBy(stints ?? [], (stint) => stint.driverNumber);
  const stopsByDriver = groupBy(done, (stop) => stop.driverNumber);
  const rows: PitRow[] = [];

  for (const driverNumber of new Set([...stopsByDriver.keys(), ...stintsByDriver.keys()])) {
    const lapNow = index ? (currentLapOf(index, driverNumber, at.time) ?? 0) : Infinity;
    const driverStints = (stintsByDriver.get(driverNumber) ?? [])
      .filter((stint) => stint.lapEnd >= stint.lapStart && stint.lapStart <= lapNow)
      .sort((a, b) => a.stintNumber - b.stintNumber || a.lapStart - b.lapStart);
    const driverStops = (stopsByDriver.get(driverNumber) ?? []).flatMap((stop) =>
      stop.lapNumber === null ? [] : [{ stop, lap: stop.lapNumber }],
    );
    const official = byClass.get(driverNumber);
    const stintEnd = driverStints.reduce((max, stint) => Math.max(max, Math.min(stint.lapEnd, lapNow)), 0);
    const stopEnd = driverStops.reduce((max, stop) => Math.max(max, stop.lap), 0);
    const reach = index ? Math.max(lapNow, stopEnd) : Math.max(official?.laps ?? 0, stintEnd, stopEnd);
    if (reach <= 0) continue;

    const segments: PitSegment[] = driverStints.map((stint) => ({
      start: stint.lapStart,
      end: Math.min(stint.lapEnd, lapNow),
      compound: stint.compound,
      dnfCap: false,
    }));
    if (segments.length === 0) segments.push({ start: 1, end: reach, compound: null, dnfCap: false });
    const retired = index ? at.time >= (retirementTimeOf(index, driverNumber) ?? Infinity) : true;
    if (official?.dnf && retired) markRetirement(segments);

    rows.push({
      driverNumber,
      name: surname(drivers.get(driverNumber), driverNumber),
      laps: index ? completedLapsOf(index, driverNumber, at.time) : reach,
      segments,
      stops: driverStops,
    });
  }

  const place = (driver: number) => byPosition.get(driver) ?? 1000 + driver;
  rows.sort((a, b) => place(a.driverNumber) - place(b.driverNumber) || a.driverNumber - b.driverNumber);

  const compounds: string[] = [];
  let hasDnf = false;
  for (const row of rows) {
    for (const segment of row.segments) {
      if (segment.dnfCap) hasDnf = true;
      else if (segment.compound && !compounds.includes(segment.compound)) compounds.push(segment.compound);
    }
  }
  const maxLap = Math.max(
    1,
    at.lapIndex?.maxLap ?? 0,
    ...(stints ?? []).map((stint) => stint.lapEnd),
    ...stops.map((stop) => stop.lapNumber ?? 0),
    ...(classification ?? []).map((entry) => entry.laps ?? 0),
  );
  return { rows, maxLap, compounds, hasDnf, shownStops: done.length };
}

/** Hatch the last few recorded laps. The bar does not grow past the laps OpenF1 sent. */
function markRetirement(segments: PitSegment[]): void {
  const last = segments[segments.length - 1];
  if (!last) return;
  const length = last.end - last.start + 1;
  const cap = Math.min(3, length);
  if (cap < length) {
    last.end -= cap;
    segments.push({ start: last.end + 1, end: last.end + cap, compound: null, dnfCap: true });
  } else {
    last.dnfCap = true;
  }
}

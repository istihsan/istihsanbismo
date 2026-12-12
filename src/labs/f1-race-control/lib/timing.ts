import type {
  ClassificationEntry,
  Driver,
  IntervalRecord,
  LapSummary,
  Latest,
  PositionRecord,
  TimingGap,
} from "../api/models.ts";
import type { TimeSeries } from "../api/modelsReplay.ts";
import { comparePositions } from "../api/normalizeTiming.ts";
import type { LapIndex } from "./lapIndex.ts";
import { isRaceLike, type SessionKind } from "./sessionKind.ts";

export type TowerRow = {
  driverNumber: number;
  /** Null when OpenF1's driver list doesn't name this car. */
  driver: Driver | null;
  position: number | null;
  interval: TimingGap;
  gapToLeader: TimingGap;
  best: number | null;
  last: number | null;
};

export type OfficialRow = ClassificationEntry & { driver: Driver | null };

export type OfficialLayout = "race" | "phases" | "best";

export type ResultStatus = "dnf" | "dns" | "dsq";

export function driverIndex(drivers: Driver[] | undefined): Map<number, Driver> {
  return new Map((drivers ?? []).map((driver) => [driver.number, driver] as const));
}

function byDriver<T extends { driverNumber: number }>(records: T[] | null | undefined) {
  return new Map((records ?? []).map((record) => [record.driverNumber, record] as const));
}

/**
 * Every listed driver plus any car with a position record. A car without one keeps a
 * null position and sorts after the placed cars. Intervals and laps join by car number
 * only: their timestamps are independent of the position records.
 */
export function buildLatestOrder(
  drivers: Driver[],
  positions: Latest<PositionRecord>,
  intervals: Latest<IntervalRecord> | null,
  laps: LapSummary[] | null,
): TowerRow[] {
  const roster = driverIndex(drivers);
  const placed = byDriver(positions.records);
  const gaps = byDriver(intervals?.records);
  const times = byDriver(laps);
  const numbers = new Set([...roster.keys(), ...placed.keys()]);

  const rows = [...numbers].map((driverNumber) => {
    const record = placed.get(driverNumber);
    const position = record ? record.position : null;
    // A leader's gap of 0 from a car no longer placed first is out of date, not a second
    // leader; so is a gap behind someone from the car now placed first.
    const recorded = gaps.get(driverNumber);
    const gap = staleLeadership(recorded, position) ? undefined : recorded;
    const lap = times.get(driverNumber);
    const row: TowerRow = {
      driverNumber,
      driver: roster.get(driverNumber) ?? null,
      position,
      interval: gap ? gap.interval : null,
      gapToLeader: gap ? gap.gapToLeader : null,
      best: lap ? lap.best : null,
      last: lap ? lap.last : null,
    };
    return { row, time: record ? Date.parse(record.date) : 0 };
  });

  // A shared position stays visible as recorded, the more recent record first.
  rows.sort(
    (a, b) =>
      comparePositions(a.row.position, b.row.position) ||
      b.time - a.time ||
      a.row.driverNumber - b.row.driverNumber,
  );
  return rows.map((entry) => entry.row);
}

export type TowerColumns = { intervals: boolean; best: boolean; last: boolean };

/**
 * Decided from the whole session, so columns never appear mid-replay; cells with nothing
 * recorded yet show a dash. In practice and qualifying the last timed lap is usually an in-lap.
 */
export function towerColumns(
  kind: SessionKind,
  intervals: TimeSeries<IntervalRecord> | null,
  lapIndex: LapIndex | null,
): TowerColumns {
  const best = lapIndex !== null && lapIndex.timed;
  return {
    intervals: intervals !== null && intervals.byDriver.size > 0,
    best,
    last: best && isRaceLike(kind),
  };
}

/** OpenF1 sends the leader's gap as 0. Position 1 alone is not proof: its timestamp is separate. */
export function isLeader(gap: TimingGap): boolean {
  return gap === 0;
}

function staleLeadership(gap: IntervalRecord | undefined, position: number | null): boolean {
  return gap !== undefined && isLeader(gap.gapToLeader) !== (position === 1);
}

/** The newest observation behind the latest order; lap start times are not observations. */
export function updatedThrough(
  positions: Latest<PositionRecord>,
  intervals: Latest<IntervalRecord> | null,
): string | null {
  const a = positions.through;
  const b = intervals ? intervals.through : null;
  if (a === null || b === null) return a ?? b;
  return Date.parse(b) > Date.parse(a) ? b : a;
}

export function buildOfficialRows(drivers: Driver[], entries: ClassificationEntry[]): OfficialRow[] {
  const roster = driverIndex(drivers);
  return entries.map((entry) => ({ ...entry, driver: roster.get(entry.driverNumber) ?? null }));
}

export function phaseCount(entries: ClassificationEntry[]): number {
  return entries.reduce((most, entry) => Math.max(most, entry.durations.length), 0);
}

/** Qualifying phases come from the result shape; best-lap tables from the session type. */
export function officialLayout(kind: SessionKind, entries: ClassificationEntry[]): OfficialLayout {
  if (phaseCount(entries) > 1) return "phases";
  if (kind === "practice" || kind === "qualifying" || kind === "sprint-qualifying") return "best";
  return "race";
}

/** Only OpenF1's own flags; a missing position alone never becomes a DSQ. */
export function resultStatus(entry: ClassificationEntry): ResultStatus | null {
  if (entry.dsq) return "dsq";
  if (entry.dns) return "dns";
  if (entry.dnf) return "dnf";
  return null;
}

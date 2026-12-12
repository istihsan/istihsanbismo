import type { IntervalRecord, LapSummary, PositionRecord } from "../api/models.ts";
import type { Lap, TimeSeries } from "../api/modelsReplay.ts";

/**
 * Laps arranged for replay reads. A lap counts as completed at start + duration.
 * Race and Sprint laps are timed by the earliest start among cars (the leader crossing
 * the line); other sessions use the selected driver's own laps.
 */
export type LapIndex = {
  /** Each car's numbered laps, in lap order. */
  byDriver: Map<number, Lap[]>;
  /** Per lap number, the earliest valid start; ascending by lap. */
  leaderStarts: { lap: number; time: number }[];
  maxLap: number;
  /** Whether any lap has a recorded duration. */
  timed: boolean;
  /** UTC milliseconds. */
  firstStart: number | null;
  lastEnd: number | null;
};

export function lapEnd(lap: Lap): number | null {
  return lap.start === null || lap.duration === null ? null : lap.start + lap.duration * 1000;
}

/** Without a replay (`t = Infinity`) every lap counts, including those OpenF1 sent no time for. */
function startedBy(lap: Lap, t: number): boolean {
  return t === Infinity || (lap.start !== null && lap.start <= t);
}

function completedBy(lap: Lap, t: number): boolean {
  if (t === Infinity) return true;
  const end = lapEnd(lap);
  return end !== null && end <= t;
}

export function buildLapIndex(laps: Lap[]): LapIndex {
  const byDriver = new Map<number, Lap[]>();
  const earliest = new Map<number, number>();
  let maxLap = 0;
  let timed = false;
  let firstStart: number | null = null;
  let lastEnd: number | null = null;
  for (const lap of laps) {
    if (lap.duration !== null) timed = true;
    const end = lapEnd(lap);
    if (end !== null && (lastEnd === null || end > lastEnd)) lastEnd = end;
    if (lap.lapNumber === null) continue;
    const list = byDriver.get(lap.driverNumber);
    if (list) list.push(lap);
    else byDriver.set(lap.driverNumber, [lap]);
    maxLap = Math.max(maxLap, lap.lapNumber);
    if (lap.start === null) continue;
    if (firstStart === null || lap.start < firstStart) firstStart = lap.start;
    const known = earliest.get(lap.lapNumber);
    if (known === undefined || lap.start < known) earliest.set(lap.lapNumber, lap.start);
  }
  for (const list of byDriver.values()) list.sort((a, b) => (a.lapNumber ?? 0) - (b.lapNumber ?? 0));
  const leaderStarts = [...earliest]
    .map(([lap, time]) => ({ lap, time }))
    .sort((a, b) => a.lap - b.lap);
  return { byDriver, leaderStarts, maxLap, timed, firstStart, lastEnd };
}

/** Best and last over laps completed by `t`. Pit-out laps include pit-lane time, so never count as best. */
export function lapSummariesAt(index: LapIndex, t: number): LapSummary[] {
  return [...index.byDriver].map(([driverNumber, laps]) => {
    let best: number | null = null;
    let last: number | null = null;
    for (const lap of laps) {
      if (lap.duration === null || !completedBy(lap, t)) continue;
      if (!lap.pitOut && (best === null || lap.duration < best)) best = lap.duration;
      last = lap.duration;
    }
    return { driverNumber, best, last };
  });
}

/** The lap a car is on at `t`: its highest lap started by then. */
export function currentLapOf(index: LapIndex, driver: number, t: number): number | null {
  let current: number | null = null;
  for (const lap of index.byDriver.get(driver) ?? []) {
    if (startedBy(lap, t)) current = lap.lapNumber;
  }
  return current;
}

/** The highest lap a car has completed by `t`, or 0. */
export function completedLapsOf(index: LapIndex, driver: number, t: number): number {
  let completed = 0;
  for (const lap of index.byDriver.get(driver) ?? []) {
    if (completedBy(lap, t)) completed = lap.lapNumber ?? completed;
  }
  return completed;
}

/** A car's median lap in milliseconds, over timed laps that weren't pit-out laps. */
function typicalLapMs(laps: Lap[]): number | null {
  const durations = laps
    .flatMap((lap) => (lap.duration === null || lap.pitOut ? [] : [lap.duration * 1000]))
    .sort((a, b) => a - b);
  return durations.length > 0 ? durations[Math.floor(durations.length / 2)] : null;
}

/**
 * When a retired car is shown as out: the end of its last recorded lap. OpenF1 leaves the
 * abandoned lap untimed, so it ends one typical lap after its start. Late is fine; early is not.
 */
export function retirementTimeOf(index: LapIndex, driver: number): number | null {
  const laps = index.byDriver.get(driver) ?? [];
  const last = laps[laps.length - 1];
  if (!last) return index.lastEnd;
  const end = lapEnd(last);
  if (end !== null) return end;
  const start = last.start ?? (laps.length > 1 ? lapEnd(laps[laps.length - 2]) : null);
  const typical = typicalLapMs(laps);
  return start !== null && typical !== null ? start + typical : index.lastEnd;
}

/** The session's lap at `t`: the leader's in races, the selected driver's elsewhere, else unknown. */
export function lapAt(
  index: LapIndex,
  t: number,
  selected: number | null,
  raceLike: boolean,
): number | null {
  if (!raceLike) return selected === null ? null : currentLapOf(index, selected, t);
  let lap: number | null = null;
  for (const start of index.leaderStarts) if (start.time <= t) lap = start.lap;
  return lap;
}

/** When a lap began: the selected car's own start when it has one, else the leader's. */
export function lapStartOf(index: LapIndex, lap: number, selected: number | null): number | null {
  if (selected !== null) {
    const own = index.byDriver.get(selected)?.find((entry) => entry.lapNumber === lap)?.start;
    if (typeof own === "number") return own;
  }
  return index.leaderStarts.find((start) => start.lap === lap)?.time ?? null;
}

/** The newest moment any timing data covers, UTC milliseconds. */
export function latestDataTime(
  index: LapIndex | null,
  positions: TimeSeries<PositionRecord> | null,
  intervals: TimeSeries<IntervalRecord> | null,
): number | null {
  const times = [index?.lastEnd, positions?.last, intervals?.last].filter(
    (time): time is number => typeof time === "number",
  );
  return times.length > 0 ? Math.max(...times) : null;
}

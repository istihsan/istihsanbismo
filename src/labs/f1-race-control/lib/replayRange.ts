import type { IntervalRecord, PositionRecord, Session } from "../api/models.ts";
import type { TimeSeries } from "../api/modelsReplay.ts";
import { type LapIndex, latestDataTime } from "./lapIndex.ts";

/** UTC milliseconds. `latestAvailable` is the newest timing data, which can end before the slot. */
export type ReplayRange = { start: number; end: number; latestAvailable: number };

function parsed(iso: string | null): number | null {
  const time = iso === null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(time) ? null : time;
}

/**
 * From the session's scheduled start to its scheduled end, stretched when a session overran.
 * A recorded end, once one can be justified, replaces that slot so the empty tail is not replayed.
 * Without a schedule the laps stand in. Null when neither can place it.
 */
export function replayRange(
  session: Session,
  lapIndex: LapIndex | null,
  positions: TimeSeries<PositionRecord> | null,
  intervals: TimeSeries<IntervalRecord> | null,
  recordedEnd: number | null = null,
): ReplayRange | null {
  const latest = latestDataTime(lapIndex, positions, intervals);
  const start = parsed(session.start) ?? lapIndex?.firstStart ?? null;
  const scheduledEnd = parsed(session.end);
  const fallback =
    scheduledEnd !== null && latest !== null
      ? Math.max(scheduledEnd, latest)
      : (scheduledEnd ?? latest);
  const end = recordedEnd !== null && start !== null && recordedEnd > start ? recordedEnd : fallback;
  if (start === null || end === null || end <= start) return null;
  const latestAvailable = latest === null ? end : Math.min(Math.max(latest, start), end);
  return { start, end, latestAvailable };
}

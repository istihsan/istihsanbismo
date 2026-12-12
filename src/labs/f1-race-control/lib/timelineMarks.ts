import type { PitStop, RaceControlMessage } from "../api/models.ts";
import type { LapIndex } from "./lapIndex.ts";
import { type FeedTag, feedTag } from "./raceControl.ts";

/** UTC milliseconds; marks outside the replay range are left out. */
export type TimeSpan = { start: number; end: number };
export type LapMark = { lap: number; time: number };
export type EventMark = { time: number; tag: FeedTag; message: string | null };
export type PitMark = { time: number; lap: number | null; driverNumber: number };

const KEY_CATEGORIES = new Set(["SafetyCar", "SessionStatus"]);
const KEY_FLAGS = new Set(["RED", "CHEQUERED", "DOUBLE YELLOW"]);

function within(time: number, span: TimeSpan): boolean {
  return Number.isFinite(time) && time >= span.start && time <= span.end;
}

/**
 * Race and Sprint laps start when the leader crosses the line. Other sessions have no
 * shared lap, so only the selected car's laps are marked, and none without a selection.
 */
export function lapMarks(
  index: LapIndex | null,
  selected: number | null,
  raceLike: boolean,
  span: TimeSpan,
): LapMark[] {
  if (!index) return [];
  const marks: LapMark[] = raceLike
    ? index.leaderStarts.map(({ lap, time }) => ({ lap, time }))
    : (index.byDriver.get(selected ?? -1) ?? []).flatMap((lap) =>
        lap.start === null || lap.lapNumber === null ? [] : [{ lap: lap.lapNumber, time: lap.start }],
      );
  return marks.filter((mark) => within(mark.time, span));
}

/** Messages that change the state of the session: Safety Cars, session status, red, chequered and double yellow flags. */
function isKeyEvent({ category, flag }: RaceControlMessage): boolean {
  return (
    (category !== null && KEY_CATEGORIES.has(category)) ||
    (flag !== null && KEY_FLAGS.has(flag.toUpperCase()))
  );
}

/** Key race-control messages, in the feed's chronological order. */
export function eventMarks(messages: RaceControlMessage[], span: TimeSpan): EventMark[] {
  return messages.flatMap((message) => {
    const time = Date.parse(message.date);
    const tag = feedTag(message);
    return tag && isKeyEvent(message) && within(time, span)
      ? [{ time, tag, message: message.message }]
      : [];
  });
}

/** Every pit stop, by time: OpenF1's recorded date, the pit-lane entry. See `pitCompletedAt`. */
export function pitMarks(stops: PitStop[], span: TimeSpan): PitMark[] {
  return stops
    .flatMap((stop) => {
      const time = Date.parse(stop.date);
      return within(time, span)
        ? [{ time, lap: stop.lapNumber, driverNumber: stop.driverNumber }]
        : [];
    })
    .sort((a, b) => a.time - b.time);
}

/** Where a moment sits along the range, 0–100. */
export function railShare(time: number, span: TimeSpan): number {
  const length = span.end - span.start;
  if (length <= 0) return 0;
  return Math.min(Math.max(((time - span.start) / length) * 100, 0), 100);
}

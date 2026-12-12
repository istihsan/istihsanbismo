import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { PitStop, RaceControlMessage } from "../api/models.ts";
import { f1Keys } from "../api/queries.ts";
import type { LapIndex } from "../lib/lapIndex.ts";
import {
  type EventMark,
  eventMarks,
  type LapMark,
  lapMarks,
  type PitMark,
  pitMarks,
} from "../lib/timelineMarks.ts";

export type TimelineMarks = { laps: LapMark[]; events: EventMark[]; pits: PitMark[] };

/**
 * Follows the cache entries the feed and pit panels load, without asking for them: the bar
 * mounts first, and asking here would move these lists ahead of the tower in the queue.
 */
function useCached<T>(queryKey: readonly unknown[]): T | undefined {
  return useQuery<T>({ queryKey, queryFn: skipToken }).data;
}

/** The timeline's marks: laps, key race-control messages and pit stops within the range. */
export function useTimelineMarks(
  sessionKey: number,
  lapIndex: LapIndex | null,
  raceLike: boolean,
  selected: number | null,
  start: number,
  end: number,
): TimelineMarks {
  const messages = useCached<RaceControlMessage[]>(f1Keys.raceControl(sessionKey));
  const stops = useCached<PitStop[]>(f1Keys.pitStops(sessionKey));
  const laps = useMemo(
    () => lapMarks(lapIndex, selected, raceLike, { start, end }),
    [lapIndex, selected, raceLike, start, end],
  );
  const events = useMemo(
    () => (messages ? eventMarks(messages, { start, end }) : []),
    [messages, start, end],
  );
  const pits = useMemo(() => (stops ? pitMarks(stops, { start, end }) : []), [stops, start, end]);
  return useMemo(() => ({ laps, events, pits }), [laps, events, pits]);
}

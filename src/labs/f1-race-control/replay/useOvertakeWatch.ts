import { useEffect, useState } from "react";
import type { Driver, PitStop } from "../api/models.ts";
import type { Overtake } from "../api/normalizeOvertakes.ts";
import { useOvertakes, usePitStops } from "../api/queries.ts";
import { useReplayState } from "./ReplayContext.ts";

const PIT_WINDOW_MS = 120_000;
const NOTICE_MS = 2600;
const HIGHLIGHT_MS = 650;

export type PositionChange = {
  id: number;
  kind: "pass" | "exchange";
  overtaker: string;
  overtaken: string;
  position: number;
  /** More than one exchange crossed the same playback step. */
  count: number;
};

function code(roster: Map<number, Driver>, number: number): string {
  return roster.get(number)?.acronym ?? `#${number}`;
}

function nearPit(pits: PitStop[], driver: number, time: number): boolean {
  return pits.some((pit) => {
    if (pit.driverNumber !== driver) return false;
    const at = Date.parse(pit.date);
    return Number.isFinite(at) && at <= time + 5_000 && time - at < PIT_WINDOW_MS;
  });
}

/**
 * Forward playback crossing a recorded exchange. Seeks, pauses, and backward
 * moves only move the baseline, so skipped events are not replayed.
 */
export function useOvertakeWatch(sessionKey: number, roster: Map<number, Driver>) {
  const overtakes = useOvertakes(sessionKey);
  const pits = usePitStops(sessionKey);
  const replay = useReplayState();
  const [cursor, setCursor] = useState<number | null>(null);
  const [notice, setNotice] = useState<PositionChange | null>(null);
  const [hot, setHot] = useState<ReadonlySet<number>>(() => new Set());
  const [overtaking, setOvertaking] = useState<ReadonlySet<number>>(() => new Set());
  const time = replay?.time ?? null;

  if (replay && time !== null && time !== cursor) {
    const prev = cursor;
    setCursor(time);
    if (prev !== null && overtakes.data) {
      const delta = time - prev;
      const seek = !replay.playing || delta <= 0 || delta > Math.max(1500, replay.speed * 500);
      if (!seek) {
        const hits = overtakes.data.filter((item) => item.time > prev && item.time <= time);
        const last = hits[hits.length - 1];
        if (last) {
          const over = new Set<number>();
          const involved = new Set<number>();
          for (const hit of hits) {
            over.add(hit.overtaking);
            involved.add(hit.overtaking);
            involved.add(hit.overtaken);
          }
          setHot(involved);
          setOvertaking(over);
          setNotice(describe(hits, pits.data ?? [], roster, last.time));
        }
      }
    }
  }

  useEffect(() => {
    if (!notice) return;
    const clearHot = window.setTimeout(() => {
      setHot(new Set());
      setOvertaking(new Set());
    }, HIGHLIGHT_MS);
    const clearNotice = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => {
      window.clearTimeout(clearHot);
      window.clearTimeout(clearNotice);
    };
  }, [notice]);

  return { notice, hot, overtaking };
}

function describe(
  hits: Overtake[],
  pits: PitStop[],
  roster: Map<number, Driver>,
  id: number,
): PositionChange {
  const last = hits[hits.length - 1];
  if (!last) {
    return { id, kind: "exchange", overtaker: "", overtaken: "", position: 0, count: 0 };
  }
  if (hits.length > 2) {
    return {
      id,
      kind: "exchange",
      overtaker: code(roster, last.overtaking),
      overtaken: code(roster, last.overtaken),
      position: last.position,
      count: hits.length,
    };
  }
  const pit = nearPit(pits, last.overtaking, last.time) || nearPit(pits, last.overtaken, last.time);
  return {
    id,
    kind: pit ? "exchange" : "pass",
    overtaker: code(roster, last.overtaking),
    overtaken: code(roster, last.overtaken),
    position: last.position,
    count: hits.length,
  };
}

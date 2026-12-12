import { useEffect, useState } from "react";
import type { F1Copy } from "../i18n/index.ts";
import { formatClock, zoneCaption } from "../lib/format.ts";
import { type LapIndex, lapAt } from "../lib/lapIndex.ts";
import type { TimeSpan } from "../lib/timelineMarks.ts";
import { formatElapsed } from "../lib/timingFormat.ts";
import type { ReplayClock } from "../replay/clock.ts";
import type { ReplayView } from "../replay/ReplayContext.ts";
import type { TimelineMarks } from "../replay/useTimelineMarks.ts";
import { ReplayRail } from "./ReplayRail.tsx";

type ReplayTimelineProps = {
  view: ReplayView;
  clock: ReplayClock;
  gmtOffset: string | null;
  lapIndex: LapIndex | null;
  raceLike: boolean;
  marks: TimelineMarks;
  /** Spans with car positions cached. */
  loaded: TimeSpan[];
  /** Which laps the lap marks follow; null without lap data. */
  lapNote: string | null;
  copy: F1Copy;
};

const SLIDER_ID = "f1rc-replay-position";
const STEP_MS = 1000;

/** A native range input: drag, click and keys (arrows, Page Up/Down, Home/End) all seek. */
export function ReplayTimeline({
  view,
  clock,
  gmtOffset,
  lapIndex,
  raceLike,
  marks,
  loaded,
  lapNote,
  copy,
}: ReplayTimelineProps) {
  const { replay, locale } = copy;
  // The value the user just set, held until the clock's next notification catches up.
  const [pending, setPending] = useState<number | null>(null);
  useEffect(() => setPending(null), [view.time]);
  const value = pending ?? view.time;

  const clockAt = (time: number) => formatClock(locale, time, gmtOffset) ?? "";
  const elapsed = formatElapsed(Math.max(value - view.start, 0) / 1000);
  const lapNumber = lapIndex ? lapAt(lapIndex, value, view.selected, raceLike) : null;
  // Outside races, laps are one car's own, so the session's highest lap isn't its total.
  const maxLap = raceLike ? (lapIndex?.maxLap ?? null) : null;
  const lap = lapNumber === null ? null : replay.lap(lapNumber, maxLap);
  // Whole steps from the start; the last one reaches past the end, and the clock stops at the end.
  const max = view.start + Math.ceil((view.end - view.start) / STEP_MS) * STEP_MS;

  // The spoken value holds still while playing, so screen readers don't narrate playback.
  const text = replay.valueText(clockAt(value), elapsed, lapNumber);
  const [spoken, setSpoken] = useState(text);
  if ((!view.playing || pending !== null) && spoken !== text) setSpoken(text);

  return (
    <div className="f1rc-timeline">
      <ReplayRail marks={marks} loaded={loaded} start={view.start} end={view.end} />
      <label htmlFor={SLIDER_ID} className="f1rc-sr">
        {replay.timeline}
      </label>
      <input
        id={SLIDER_ID}
        type="range"
        className="f1rc-range"
        min={view.start}
        max={max}
        step={STEP_MS}
        value={value}
        aria-valuetext={spoken}
        onChange={(event) => {
          const time = Math.min(Number(event.target.value), view.end);
          setPending(time);
          clock.seek(time);
        }}
      />
      <div className="f1rc-timeline__labels">
        <p className="f1rc-timeline__edge">
          <span className="f1rc-field__label">{replay.start}</span>
          <span className="f1rc-timeline__time">{clockAt(view.start)}</span>
        </p>
        <p className="f1rc-timeline__now">
          <span className="f1rc-timeline__focus">
            <span className="f1rc-timeline__kicker">{replay.elapsed}</span>
            <span className="f1rc-timeline__figure">{elapsed}</span>
          </span>
          {lap ? <span className="f1rc-timeline__figure">{lap}</span> : null}
          <span className="f1rc-timeline__clock">
            {clockAt(value)}
            <span className="f1rc-muted"> {zoneCaption(copy.labels.localTime, gmtOffset)}</span>
          </span>
        </p>
        <p className="f1rc-timeline__edge f1rc-timeline__edge--end">
          <span className="f1rc-field__label">{replay.end}</span>
          <span className="f1rc-timeline__time">{clockAt(view.end)}</span>
        </p>
      </div>
      <p className="f1rc-rail-key">
        <span aria-hidden="true" className="f1rc-rail-key__item">
          <span className="f1rc-rail-key__swatch f1rc-rail-key__swatch--laps" />
          {replay.railLaps}
        </span>
        <span aria-hidden="true" className="f1rc-rail-key__item">
          <span className="f1rc-rail-key__swatch f1rc-rail-key__swatch--events" />
          {replay.railEvents}
        </span>
        <span aria-hidden="true" className="f1rc-rail-key__item">
          <span className="f1rc-rail-key__swatch f1rc-rail-key__swatch--pit" />
          {replay.railPits}
        </span>
        <span aria-hidden="true" className="f1rc-rail-key__item">
          <span className="f1rc-rail-key__swatch f1rc-rail-key__swatch--loaded" />
          {replay.railLoaded}
        </span>
        {lapNote ? <span className="f1rc-rail-key__note">{lapNote}</span> : null}
      </p>
    </div>
  );
}

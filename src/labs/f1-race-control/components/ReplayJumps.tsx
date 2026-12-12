import { memo, useMemo } from "react";
import type { Driver } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { lapAt, type LapIndex, lapStartOf } from "../lib/lapIndex.ts";
import type { TimelineMarks } from "../replay/useTimelineMarks.ts";
import { CommandMenu } from "./menu/CommandMenu.tsx";
import { EventPicker } from "./menu/EventPicker.tsx";
import { InstrumentSelect } from "./menu/InstrumentSelect.tsx";

type ReplayJumpsProps = {
  marks: TimelineMarks;
  lapIndex: LapIndex | null;
  selected: number | null;
  roster: Map<number, Driver>;
  gmtOffset: string | null;
  now: number;
  currentLap: number | null;
  raceLike: boolean;
  /** Shown in the lap select when it has no laps to offer. */
  lapsEmpty: string;
  onSeek: (time: number) => void;
  copy: F1Copy;
};

/**
 * Lap, race-control and pit-stop jumps. Choosing one seeks to the recorded time.
 * Lap labels are only "Lap N"; the timestamp stays on the option's seek target.
 */
export const ReplayJumps = memo(function ReplayJumps({
  marks,
  lapIndex,
  selected,
  roster,
  gmtOffset,
  now,
  currentLap,
  raceLike,
  lapsEmpty,
  onSeek,
  copy,
}: ReplayJumpsProps) {
  const { replay } = copy;
  const laps = useMemo(
    () =>
      marks.laps.map(({ lap, time }) => ({
        lap,
        time: (lapIndex && lapStartOf(lapIndex, lap, selected)) ?? time,
      })),
    [marks.laps, lapIndex, selected],
  );
  const events = useMemo(
    () =>
      marks.events.map((event) => ({
        ...event,
        lap: lapIndex ? lapAt(lapIndex, event.time, selected, raceLike) : null,
      })),
    [marks.events, lapIndex, selected, raceLike],
  );
  const stops = useMemo(
    () =>
      marks.pits.map((stop) => ({
        ...stop,
        driver: roster.get(stop.driverNumber) ?? null,
      })),
    [marks.pits, roster],
  );

  return (
    <div className="f1rc-jumps">
      <div className="f1rc-jumps__field f1rc-jumps__field--lap">
        <span id="f1rc-jump-lap-label" className="f1rc-sr">
          {replay.jumpLap}
        </span>
        <InstrumentSelect
          id="f1rc-jump-lap"
          className="f1rc-pills--laps"
          labelledBy="f1rc-jump-lap-label"
          scrollX
          value={currentLap === null ? "" : String(currentLap)}
          placeholder={laps.length > 0 ? `${replay.jumpLap}…` : lapsEmpty}
          options={laps.map((lap) => ({ value: String(lap.lap), label: replay.lap(lap.lap, null) }))}
          onChange={(next) => {
            const lap = laps.find((item) => String(item.lap) === next);
            if (lap) onSeek(lap.time);
          }}
        />
      </div>
      <div className="f1rc-jumps__field">
        <label htmlFor="f1rc-jump-event" className="f1rc-sr">
          {replay.jumpEvent}
        </label>
        <EventPicker
          id="f1rc-jump-event"
          events={events}
          now={now}
          gmtOffset={gmtOffset}
          placeholder={`${replay.jumpEvent}…`}
          empty={replay.jumpNone}
          onSeek={onSeek}
          copy={copy}
        />
      </div>
      <div className="f1rc-jumps__field">
        <label htmlFor="f1rc-jump-pit" className="f1rc-sr">
          {replay.jumpPit}
        </label>
        <CommandMenu
          id="f1rc-jump-pit"
          stops={stops}
          now={now}
          gmtOffset={gmtOffset}
          placeholder={`${replay.jumpPit}…`}
          empty={replay.jumpNone}
          onSeek={onSeek}
          copy={copy}
        />
      </div>
    </div>
  );
});

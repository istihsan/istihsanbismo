import { memo } from "react";
import { railShare, type TimeSpan } from "../lib/timelineMarks.ts";
import type { TimelineMarks } from "../replay/useTimelineMarks.ts";

type ReplayRailProps = { marks: TimelineMarks; loaded: TimeSpan[]; start: number; end: number };

function lapClass(lap: number): string {
  if (lap === 1 || lap % 10 === 0) return "f1rc-rail__lap f1rc-rail__lap--major";
  return lap % 5 === 0 ? "f1rc-rail__lap f1rc-rail__lap--minor" : "f1rc-rail__lap";
}

/**
 * Laps, key race-control messages, pit stops and loaded car positions along the replay
 * range. Hidden from assistive tech: every mark is also an option in the jump selects.
 * Lanes keep their height when empty, so selecting a driver never shifts the bar.
 */
export const ReplayRail = memo(function ReplayRail({ marks, loaded, start, end }: ReplayRailProps) {
  const at = (time: number) => ({ left: `${railShare(time, { start, end })}%` });
  return (
    <div className="f1rc-rail" aria-hidden="true">
      <div className="f1rc-rail__lane f1rc-rail__lane--laps">
        {marks.laps.map(({ lap, time }) => (
          <span key={lap} className={lapClass(lap)} style={at(time)}>
            {lap === 1 || lap % 5 === 0 ? <span className="f1rc-rail__lap-label">{lap}</span> : null}
          </span>
        ))}
      </div>
      <div className="f1rc-rail__lane">
        {marks.events.map(({ time, tag }, index) => (
          <span
            key={`${time}-${index}`}
            className={`f1rc-rail__event f1rc-rail__event--${tag.tone}`}
            style={at(time)}
          />
        ))}
      </div>
      <div className="f1rc-rail__lane">
        {marks.pits.map(({ time, driverNumber }) => (
          <span key={`${time}-${driverNumber}`} className="f1rc-rail__pit" style={at(time)} />
        ))}
      </div>
      <div className="f1rc-rail__loaded">
        {loaded.map((span) => {
          const from = railShare(span.start, { start, end });
          const width = railShare(span.end, { start, end }) - from;
          return width > 0 ? (
            <span key={span.start} style={{ left: `${from}%`, width: `${width}%` }} />
          ) : null;
        })}
      </div>
    </div>
  );
});

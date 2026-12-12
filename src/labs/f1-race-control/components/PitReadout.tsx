import type { PitStop } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatPitTime } from "../lib/timingFormat.ts";
import { Missing } from "./Missing.tsx";

type PitReadoutStop = { name: string; lap: number; stop: PitStop };

type PitReadoutProps = { active: PitReadoutStop | null; copy: F1Copy };

/** Durations of the stop under the pointer or focus. Hidden from screen readers: each mark's label says the same. */
export function PitReadout({ active, copy }: PitReadoutProps) {
  const { pits, common } = copy;
  const { columns } = pits;
  const value = (seconds: number | null) => {
    const formatted = formatPitTime(seconds);
    return formatted === null ? <Missing label={common.noData} /> : `${formatted}s`;
  };

  return (
    <p className="f1rc-pits-readout" aria-hidden="true">
      {active ? (
        <>
          <span className="f1rc-pits-readout__who">
            {active.name}
            <span className="f1rc-muted">
              {columns.lap} {active.lap}
            </span>
          </span>
          <span>
            {columns.stop}{" "}
            <span className="f1rc-pits-readout__value">{value(active.stop.stopDuration)}</span>
          </span>
          <span>
            {columns.lane}{" "}
            <span className="f1rc-pits-readout__value">{value(active.stop.laneDuration)}</span>
          </span>
        </>
      ) : (
        <span className="f1rc-muted">{pits.hover}</span>
      )}
    </p>
  );
}

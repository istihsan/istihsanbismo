import { useMemo, useState } from "react";
import type { Session } from "../api/models.ts";
import { useDrivers, usePitStops, usePositions, useSessionResults, useStints } from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import type { LapIndex } from "../lib/lapIndex.ts";
import { buildPitRows, type PitChart as Chart, pitCompletedAt } from "../lib/pitRows.ts";
import { queryStatus, type RetryState, useRetry } from "../lib/queryStatus.ts";
import { latestAt } from "../lib/timeIndex.ts";
import { driverIndex } from "../lib/timing.ts";
import { formatPitTime } from "../lib/timingFormat.ts";
import { useReplayClock, useReplayTime } from "../replay/ReplayContext.ts";
import { Panel } from "./Panel.tsx";
import { PitReadout } from "./PitReadout.tsx";
import { QueryBoundary, RetryButton } from "./QueryBoundary.tsx";

type PitStopTimelineProps = { session: Session; lapIndex: LapIndex | null; copy: F1Copy };

const ID = "f1rc-pits";
const KNOWN = ["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"] as const;

/** Stop is stop_duration, pit lane is lane_duration; the deprecated total is never read. */
export function PitStopTimeline({ session, lapIndex, copy }: PitStopTimelineProps) {
  const { pits } = copy;
  const clock = useReplayClock();
  const time = useReplayTime();
  const stops = usePitStops(session.key);
  const stints = useStints(session.key);
  const stintsRetry = useRetry(stints);
  const drivers = useDrivers(session.key);
  const results = useSessionResults(session.key);
  const positions = usePositions(session.key);
  const chart = useMemo(
    () =>
      stops.data
        ? buildPitRows(stops.data, stints.data, driverIndex(drivers.data), results.data, {
            time,
            lapIndex,
            positions: positions.data ? latestAt(positions.data, time).records : [],
          })
        : null,
    [stops.data, stints.data, drivers.data, results.data, positions.data, lapIndex, time],
  );
  const hasStops = stops.isSuccess && stops.data.length > 0;

  return (
    <Panel
      id={ID}
      heading={pits.heading}
      status={queryStatus(stops, copy, (list) => pits.count(chart?.shownStops ?? 0, list.length))}
      statusError={stops.isError}
      statusLive={clock === null}
      index="06"
      className="f1rc-area-pits f1rc-panel--board"
      footer={
        hasStops ? (
          <p className="f1rc-panel__note">
            {clock ? `${pits.legend} ${pits.orderNote}` : pits.legend}
          </p>
        ) : null
      }
    >
      <QueryBoundary query={stops} copy={copy} rows={5}>
        {(list) =>
          list.length === 0 ? (
            <p className="f1rc-empty">{pits.empty}</p>
          ) : !chart || chart.rows.length === 0 ? (
            <p className="f1rc-empty">{pits.noneYet}</p>
          ) : (
            <PitChart
              chart={chart}
              stintsRetry={stintsRetry}
              notSynced={clock !== null && lapIndex === null}
              noStationary={list.every((stop) => stop.stopDuration === null)}
              onSeek={clock ? clock.seek : undefined}
              copy={copy}
            />
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

type PitChartProps = {
  chart: Chart;
  stintsRetry: RetryState;
  notSynced: boolean;
  noStationary: boolean;
  /** Present during a replay: a stop mark jumps the replay to that stop. */
  onSeek?: (time: number) => void;
  copy: F1Copy;
};

function compoundKind(compound: string | null): string {
  const name = compound ?? "";
  return (KNOWN as readonly string[]).includes(name) ? name.toLowerCase() : "unknown";
}

function duration(value: number | null, missing: string): string {
  const formatted = formatPitTime(value);
  return formatted === null ? missing : `${formatted}s`;
}

/** Horizontal stint bars. A numbered mark is one pit stop; hover reports both durations. */
function PitChart({ chart, stintsRetry, notSynced, noStationary, onSeek, copy }: PitChartProps) {
  const { pits, common } = copy;
  const { columns } = pits;
  const [active, setActive] = useState<string | null>(null);
  const selected = chart.rows
    .flatMap((row) => row.stops.map((marker) => ({ name: row.name, driverNumber: row.driverNumber, ...marker })))
    .find((marker) => `${marker.stop.date}-${marker.driverNumber}-${marker.lap}` === active);
  const notices = [
    noStationary ? pits.noStopTimes : null,
    notSynced ? pits.notSynced : null,
    chart.shownStops === 0 ? pits.noneYet : null,
  ].filter((notice): notice is string => notice !== null);

  return (
    <>
      {notices.length > 0 ? (
        <ul className="f1rc-notices">
          {notices.map((notice) => (
            <li key={notice}>{notice}</li>
          ))}
        </ul>
      ) : null}
      {stintsRetry.failed ? (
        <p className="f1rc-inline-note">
          {pits.stintsFailed}{" "}
          <RetryButton retry={stintsRetry} copy={copy} className="f1rc-text-button" />
        </p>
      ) : null}
      <PitReadout active={selected ?? null} copy={copy} />
      <div className="f1rc-stints" role="group" aria-label={pits.heading}>
        {chart.rows.map((row) => (
          <div key={row.driverNumber} className="f1rc-stint">
            <span className="f1rc-stint__name">{row.name}</span>
            <span className="f1rc-stint__track">
              {row.segments.map((segment) => (
                <span
                  key={`${segment.start}-${segment.end}-${segment.compound}`}
                  className={`f1rc-stint__seg f1rc-compound--${segment.dnfCap ? "dnf" : compoundKind(segment.compound)}`}
                  style={{
                    left: `${((segment.start - 1) / chart.maxLap) * 100}%`,
                    width: `${((segment.end - segment.start + 1) / chart.maxLap) * 100}%`,
                  }}
                />
              ))}
              {row.stops.map(({ stop, lap }) => {
                const id = `${stop.date}-${row.driverNumber}-${lap}`;
                const label = `${row.name}. ${columns.lap} ${lap}. ${columns.stop} ${duration(stop.stopDuration, common.noData)}. ${columns.lane} ${duration(stop.laneDuration, common.noData)}.${onSeek ? ` ${pits.jumpTo}.` : ""}`;
                return (
                  <button
                    key={id}
                    type="button"
                    className={id === active ? "f1rc-stint__stop f1rc-stint__stop--active" : "f1rc-stint__stop"}
                    style={{ left: `${(lap / chart.maxLap) * 100}%` }}
                    aria-label={label}
                    // To the exit: at the entry this mark, and the focus on it, would disappear.
                    onClick={onSeek ? () => onSeek(pitCompletedAt(stop)) : undefined}
                    onPointerEnter={() => setActive(id)}
                    onPointerLeave={(event) => {
                      if (event.currentTarget.matches(":focus")) return;
                      setActive((current) => (current === id ? null : current));
                    }}
                    onFocus={() => setActive(id)}
                    onBlur={() => setActive((current) => (current === id ? null : current))}
                  >
                    {lap}
                  </button>
                );
              })}
            </span>
            <span className="f1rc-stint__laps">{row.laps}</span>
          </div>
        ))}
      </div>
      <ul className="f1rc-stint-key">
        {chart.compounds.map((compound) => (
          <li key={compound}>
            <span className={`f1rc-stint-key__swatch f1rc-compound--${compoundKind(compound)}`} />
            {pits.compounds[compound as keyof typeof pits.compounds] ?? compound}
          </li>
        ))}
        {chart.hasDnf ? (
          <li>
            <span className="f1rc-stint-key__swatch f1rc-compound--dnf" />
            {pits.compounds.DNF}
          </li>
        ) : null}
      </ul>
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import type { CarSample } from "../../api/normalizeTelemetry.ts";
import type { Driver, Session } from "../../api/models.ts";
import { useStints } from "../../api/queries.ts";
import { useCarData } from "../../api/telemetry.ts";
import { SupersededRequest } from "../../api/throttle.ts";
import type { F1Copy } from "../../i18n/index.ts";
import { currentLapOf, type LapIndex } from "../../lib/lapIndex.ts";
import { useRetry } from "../../lib/queryStatus.ts";
import {
  heldSample,
  lapProgress,
  sampleAtProgress,
  samplesInLap,
  stintForLap,
  traceColour,
  windowForLap,
} from "../../lib/telemetry.ts";
import { useReducedMotion } from "../../lib/useReducedMotion.ts";
import { useReplayClock, useReplayState } from "../../replay/ReplayContext.ts";
import { Swatch } from "../DriverIdentity.tsx";
import { DriverPicker } from "../menu/DriverPicker.tsx";
import { Panel } from "../Panel.tsx";
import { QueryError } from "../QueryBoundary.tsx";
import { TelemetryCharts, type TelemetryPlayhead, type TelemetrySeries } from "./TelemetryCharts.tsx";
import { TelemetryComparisonWindow } from "./TelemetryComparisonWindow.tsx";
import { TelemetryReadout } from "./TelemetryReadout.tsx";
import { TelemetrySummary } from "./TelemetrySummary.tsx";

const EMPTY: never[] = [];
const COLOUR_A = "#e9ebee";

type TelemetryLabProps = {
  session: Session;
  lapIndex: LapIndex | null;
  lapsPending: boolean;
  roster: Map<number, Driver>;
  copy: F1Copy;
};

function nameOf(driver: Driver | undefined, number: number): string {
  return driver?.acronym ?? `#${number}`;
}

/** Inline replay telemetry. Two-driver comparison opens in the floating window. */
export function TelemetryLab({ session, lapIndex, lapsPending, roster, copy }: TelemetryLabProps) {
  const text = copy.telemetry;
  const clock = useReplayClock();
  const replay = useReplayState();
  const reduced = useReducedMotion();
  const stints = useStints(session.key);
  const launchRef = useRef<HTMLButtonElement>(null);
  const playheadRef = useRef<TelemetryPlayhead>(null);
  const hoverRef = useRef<number | null>(null);
  const sampleRef = useRef<CarSample | null>(null);
  const [localDriver, setLocalDriver] = useState<number | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareSignal, setCompareSignal] = useState(0);
  const [reading, setReading] = useState<CarSample | null>(null);

  const driver = replay ? replay.selected : localDriver;
  const cars = useMemo(() => {
    const numbers = new Set<number>(roster.keys());
    if (lapIndex) for (const number of lapIndex.byDriver.keys()) numbers.add(number);
    return [...numbers].sort((a, b) => a - b);
  }, [roster, lapIndex]);
  const laps = driver !== null && lapIndex ? (lapIndex.byDriver.get(driver) ?? EMPTY) : EMPTY;
  const replayLap = replay && driver !== null && lapIndex ? currentLapOf(lapIndex, driver, replay.time) : null;
  const bounds = useMemo(() => (replayLap === null ? null : windowForLap(laps, replayLap)), [laps, replayLap]);
  const primary = useCarData(session.key, driver, replayLap, bounds && { from: bounds.queryFrom, to: bounds.queryTo }, "now");
  const shown = useMemo(() => (primary.data && bounds ? samplesInLap(primary.data, bounds) : EMPTY), [primary.data, bounds]);
  const driverInfo = driver === null ? undefined : roster.get(driver);
  const series = useMemo(() => {
    const list: TelemetrySeries[] = [];
    if (bounds && shown.length > 0 && driver !== null) {
      list.push({ samples: shown, window: bounds, colour: traceColour(driverInfo?.teamColour ?? null) ?? COLOUR_A, dashed: false });
    }
    return list;
  }, [bounds, shown, driver, driverInfo]);

  const loading = Boolean(driver !== null && bounds && !primary.data && (primary.isFetching || primary.error instanceof SupersededRequest));
  const failed = primary.isError && !(primary.error instanceof SupersededRequest);
  const retry = useRetry(primary);
  const lapRecord = laps.find((lap) => lap.lapNumber === replayLap) ?? null;
  const status = !driver ? "" : lapsPending ? text.loadingLaps : loading ? text.loading : failed ? copy.states.error : series.length > 0 ? text.ready : text.unavailable;

  useEffect(() => {
    const head = playheadRef.current;
    if (!clock || !bounds || !head) return;
    const publish = (sample: CarSample | null) => {
      if (sample === sampleRef.current) return;
      sampleRef.current = sample;
      setReading(sample);
    };
    const draw = (time: number) => {
      const hover = hoverRef.current;
      if (hover !== null) return;
      const inside = time >= bounds.from && time < bounds.to;
      head.setProgress(inside ? lapProgress(time, bounds) : null);
      publish(inside ? heldSample(shown, time) : null);
    };
    draw(clock.getTime());
    if (reduced) return clock.subscribe(() => draw(clock.getTime()));
    return clock.subscribeFrame(draw);
  }, [clock, bounds, shown, reduced, series.length]);

  function inspect(progress: number | null) {
    hoverRef.current = progress;
    if (!bounds) return;
    if (progress === null) {
      const time = clock?.getTime();
      const inside = time !== undefined && time >= bounds.from && time < bounds.to;
      playheadRef.current?.setProgress(inside && time !== undefined ? lapProgress(time, bounds) : null);
      const sample = inside && time !== undefined ? heldSample(shown, time) : null;
      sampleRef.current = sample;
      setReading(sample);
      return;
    }
    playheadRef.current?.setProgress(progress);
    const sample = sampleAtProgress(shown, bounds, progress);
    sampleRef.current = sample;
    setReading(sample);
  }

  function choose(number: number | null) {
    if (clock) clock.select(number);
    else setLocalDriver(number);
  }

  function openCompare() {
    setCompareOpen(true);
    setCompareSignal((current) => current + 1);
  }

  function closeCompare() {
    setCompareOpen(false);
    launchRef.current?.focus();
  }

  return (
    <>
      <Panel id="f1rc-telemetry" heading={text.heading} index="07" className="f1rc-area-telemetry" status={status} statusError={failed} statusLive={false}>
        <div className="f1rc-telemetry">
          <div className="f1rc-telemetry__bar">
            <div className="f1rc-telemetry__field">
              <span id="f1rc-telemetry-driver-label" className="f1rc-field__label">{text.selectDriver}</span>
              <DriverPicker
                id="f1rc-telemetry-driver"
                describedBy="f1rc-telemetry-driver-label"
                cars={cars}
                drivers={roster}
                car={driver}
                emptyLabel={text.selectDriver}
                copy={copy}
                onChange={choose}
              />
            </div>
            <button ref={launchRef} type="button" className="f1rc-button f1rc-compare-launch" aria-expanded={compareOpen} onClick={openCompare}>
              {text.compareDrivers}
              <svg className="f1rc-compare__glyph" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 11L11 3M6 3h5v5" />
              </svg>
            </button>
          </div>

          {driver !== null ? (
            <p className="f1rc-telemetry__identity">
              <Swatch colour={driverInfo?.teamColour ?? null} />
              <span className="f1rc-telemetry__num">{driver}</span>
              <span>{driverInfo?.fullName ?? nameOf(driverInfo, driver)}</span>
              {driverInfo?.teamName ? <span className="f1rc-telemetry__team">{driverInfo.teamName}</span> : null}
              {lapRecord?.lapNumber != null ? (
                <span className="f1rc-telemetry__lap">
                  {text.lap(lapRecord.lapNumber)}
                  {lapRecord.pitOut ? ` · ${text.pitOut}` : ""}
                </span>
              ) : null}
            </p>
          ) : (
            <p className="f1rc-note">{text.driverPrompt}</p>
          )}

          {driver === null ? null : lapsPending ? (
            <p className="f1rc-note">{text.loadingLaps}</p>
          ) : !replay ? (
            <p className="f1rc-note">{text.noReplay}</p>
          ) : replayLap === null ? (
            <p className="f1rc-note">{text.noLap}</p>
          ) : loading ? (
            <p className="f1rc-note">{text.loading}</p>
          ) : failed ? (
            <QueryError retry={retry} copy={copy} />
          ) : series.length === 0 ? (
            <p className="f1rc-note">{text.unavailable}</p>
          ) : (
            <>
              <div className="f1rc-telemetry__readout">
                <TelemetryReadout
                  title={nameOf(driverInfo, driver)}
                  sample={reading}
                  locale={copy.locale}
                  gmtOffset={session.gmtOffset}
                  noData={copy.common.noData}
                  copy={text}
                />
              </div>
              <TelemetryCharts ref={playheadRef} live series={series} cursor={null} comparing={false} copy={text} onHover={inspect} />
              <TelemetrySummary
                sides={[{ driver: driverInfo, number: driver, lap: lapRecord, stint: replayLap === null ? null : stintForLap(stints.data, driver, replayLap) }]}
                locale={copy.locale}
                noData={copy.common.noData}
                copy={text}
              />
              <p className="f1rc-panel__note">{text.approximate}</p>
              <p className="f1rc-panel__note">{text.brakeNote}</p>
              <p className="f1rc-panel__note">{text.gaps}</p>
            </>
          )}
        </div>
      </Panel>
      <TelemetryComparisonWindow
        open={compareOpen}
        signal={compareSignal}
        onClose={closeCompare}
        session={session}
        lapIndex={lapIndex}
        lapsPending={lapsPending}
        roster={roster}
        seedDriver={driver}
        seedLap={replayLap}
        copy={copy}
      />
    </>
  );
}

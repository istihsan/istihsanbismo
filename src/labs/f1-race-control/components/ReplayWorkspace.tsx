import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import type { Driver, Meeting, Session } from "../api/models.ts";
import { useDrivers, useIntervals, useLaps, usePositions } from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import { buildLapIndex, type LapIndex } from "../lib/lapIndex.ts";
import { type ReplayRange, replayRange } from "../lib/replayRange.ts";
import { recordsIntervals, type SessionKind, sessionKind } from "../lib/sessionKind.ts";
import { driverIndex } from "../lib/timing.ts";
import { outlinePath } from "../lib/trackGeometry.ts";
import { useReducedMotion } from "../lib/useReducedMotion.ts";
import { releaseStartup, startupPlayed, markStartupPlayed } from "../motion/startup.ts";
import { useReplayClock } from "../replay/ReplayContext.ts";
import { ReplayProvider } from "../replay/ReplayProvider.tsx";
import { useLocationFeed } from "../replay/useLocationFeed.ts";
import { useRecordedReplayEnd } from "../replay/useRecordedEnd.ts";
import { useTrackGeometry } from "../replay/useTrackGeometry.ts";
import { type BootStep, SessionBoot } from "./SessionBoot.tsx";
import { PitStopTimeline } from "./PitStopTimeline.tsx";
import { RaceControlFeed } from "./RaceControlFeed.tsx";
import { ReplayBar } from "./ReplayBar.tsx";
import { TimingTower } from "./TimingTower.tsx";
import { TrackMap } from "./TrackMap.tsx";
import { TelemetryLab } from "./telemetry/TelemetryLab.tsx";
import { WeatherPanel } from "./WeatherPanel.tsx";

type ReplayWorkspaceProps = {
  session: Session;
  /** Carries the circuit data URL the map reads. */
  meeting: Meeting | null;
  /** The meeting list is still loading, so whether the circuit has a URL isn't known yet. */
  meetingPending: boolean;
  copy: F1Copy;
};

/** One replay clock drives every panel. Without a range the panels show the latest data. */
export function ReplayWorkspace({ session, meeting, meetingPending, copy }: ReplayWorkspaceProps) {
  const kind = sessionKind(session);
  const played = startupPlayed(session.key);
  const [awake, setAwake] = useState(played);
  const [boot, setBoot] = useState(!played);
  const [panels, setPanels] = useState(false);
  const releasePanels = useCallback(() => setPanels(true), []);
  useEffect(() => {
    if (startupPlayed(session.key)) markStartupPlayed(session.key);
    return () => releaseStartup(session.key);
  }, [session.key]);
  // The circuit needs laps, positions and intervals before it can ask for a lap trace.
  // Those three, and the trace, go out ahead of the other panels.
  const laps = useLaps(session.key);
  const positions = usePositions(session.key);
  const intervals = useIntervals(recordsIntervals(kind) ? session.key : null);
  const drivers = useDrivers(panels ? session.key : null);

  const roster = useMemo(() => driverIndex(drivers.data), [drivers.data]);
  const lapIndex = useMemo(
    () => (laps.data && laps.data.length > 0 ? buildLapIndex(laps.data) : null),
    [laps.data],
  );
  const recordedEnd = useRecordedReplayEnd(session, lapIndex?.lastEnd ?? null);
  const range = useMemo(
    () => replayRange(session, lapIndex, positions.data ?? null, intervals.data ?? null, recordedEnd),
    [session, lapIndex, positions.data, intervals.data, recordedEnd],
  );

  const underMap = (
    <>
      <RaceControlFeed session={session} kind={kind} copy={copy} />
      <WeatherPanel session={session} copy={copy} />
    </>
  );

  return (
    <ReplayProvider range={range}>
      <div className={workspaceClass(range !== null, awake)}>
        <ReplayStage
          session={session}
          kind={kind}
          range={range}
          lapIndex={lapIndex}
          lapsPending={laps.isPending}
          pending={laps.isPending || positions.isPending}
          circuitUrl={range ? (meeting?.circuitInfoUrl ?? null) : null}
          circuitPending={meetingPending}
          roster={roster}
          copy={copy}
          showBoot={boot}
          onAwake={() => setAwake(true)}
          onBootDone={() => setBoot(false)}
          onPanels={releasePanels}
          driversStep={queryStep(drivers.isPending, drivers.isError)}
          timingStep={queryStep(positions.isPending || laps.isPending, positions.isError)}
          onRetryDrivers={() => void drivers.refetch()}
        >
          {panels && range ? underMap : null}
        </ReplayStage>
        {panels ? <TimingTower session={session} kind={kind} lapIndex={lapIndex} copy={copy} /> : null}
        {panels && !range ? underMap : null}
        {panels ? <PitStopTimeline session={session} lapIndex={lapIndex} copy={copy} /> : null}
        {panels ? (
          <TelemetryLab
            session={session}
            lapIndex={lapIndex}
            lapsPending={laps.isPending}
            roster={roster}
            copy={copy}
          />
        ) : null}
      </div>
    </ReplayProvider>
  );
}

function workspaceClass(hasMap: boolean, awake: boolean): string {
  return ["f1rc-workspace", hasMap ? "" : "f1rc-workspace--no-map", awake ? "f1rc-workspace--awake" : ""]
    .filter(Boolean)
    .join(" ");
}

function queryStep(pending: boolean, failed: boolean): BootStep {
  if (pending) return "wait";
  if (failed) return "failed";
  return "ready";
}

type ReplayStageProps = {
  session: Session;
  kind: SessionKind;
  range: ReplayRange | null;
  lapIndex: LapIndex | null;
  lapsPending: boolean;
  pending: boolean;
  circuitUrl: string | null;
  circuitPending: boolean;
  roster: Map<number, Driver>;
  copy: F1Copy;
  showBoot: boolean;
  onAwake: () => void;
  onBootDone: () => void;
  /** Other panels may request data once the circuit is no longer waiting on its own calls. */
  onPanels: () => void;
  driversStep: BootStep;
  timingStep: BootStep;
  onRetryDrivers: () => void;
  /** Race control and weather. With a map they share its column; otherwise they follow the tower. */
  children?: ReactNode;
};

/** The bar and the map share the car-position feed: the map draws it, the bar reports on it. */
function ReplayStage({
  session,
  kind,
  range,
  lapIndex,
  lapsPending,
  pending,
  circuitUrl,
  circuitPending,
  roster,
  copy,
  showBoot,
  onAwake,
  onBootDone,
  onPanels,
  driversStep,
  timingStep,
  onRetryDrivers,
  children,
}: ReplayStageProps) {
  const clock = useReplayClock();
  const reduced = useReducedMotion();
  const geometry = useTrackGeometry(session.key, circuitUrl, circuitPending, lapIndex, lapsPending, range);
  useEffect(() => {
    if (geometry.status !== "loading") onPanels();
  }, [geometry.status, onPanels]);
  // Positions load only for a drawn map; without one they would cost requests for nothing.
  const drawing = geometry.status === "ready";
  const feed = useLocationFeed(session.key, clock, drawing, range?.end ?? 0);
  const circuitStep: BootStep =
    geometry.status === "loading" ? "wait" : geometry.status === "ready" ? "ready" : "empty";
  const sampleCount = feed.current.data?.tracks.size ?? 0;
  const positionsStep: BootStep = !drawing
    ? circuitStep === "wait"
      ? "wait"
      : "empty"
    : feed.failed
      ? "failed"
      : feed.loading
        ? "wait"
        : sampleCount === 0
          ? "empty"
          : "ready";
  const path =
    geometry.status === "ready" ? outlinePath(geometry.outline, geometry.projection, geometry.closed) : null;
  const viewBox = geometry.status === "ready" ? geometry.projection.viewBox : null;

  return (
    <>
      {showBoot ? (
        <SessionBoot
          sessionKey={session.key}
          title={session.circuitName ?? session.location ?? session.name}
          sessionName={session.name}
          drivers={driversStep}
          timing={timingStep}
          circuit={circuitStep}
          positions={positionsStep}
          path={path}
          viewBox={viewBox}
          reduced={reduced}
          onRetry={driversStep === "failed" ? onRetryDrivers : undefined}
          onReveal={onAwake}
          onDone={onBootDone}
          copy={copy}
        />
      ) : null}
      <ReplayBar
        session={session}
        kind={kind}
        range={range}
        lapIndex={lapIndex}
        pending={pending}
        location={drawing ? feed : null}
        roster={roster}
        copy={copy}
      />
      {clock ? (
        <div className="f1rc-stack">
          <TrackMap
            session={session}
            geometry={geometry}
            feed={feed}
            clock={clock}
            roster={roster}
            copy={copy}
          />
          {children}
        </div>
      ) : (
        children
      )}
    </>
  );
}

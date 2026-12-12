import { useEffect, useMemo, useRef, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import type { Session } from "../api/models.ts";
import {
  useDrivers,
  useIntervals,
  useLaps,
  usePositions,
  useSessionResults,
} from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import { type LapIndex, lapSummariesAt } from "../lib/lapIndex.ts";
import { queryStatus, useRetry } from "../lib/queryStatus.ts";
import { recordsIntervals, type SessionKind } from "../lib/sessionKind.ts";
import { latestAt } from "../lib/timeIndex.ts";
import { buildLatestOrder, driverIndex, towerColumns, updatedThrough } from "../lib/timing.ts";
import { useReducedMotion } from "../lib/useReducedMotion.ts";
import { useReplayClock, useReplayState } from "../replay/ReplayContext.ts";
import { useOvertakeWatch } from "../replay/useOvertakeWatch.ts";
import { Panel } from "./Panel.tsx";
import { QueryError, Skeleton } from "./QueryBoundary.tsx";
import { TowerLatest } from "./TowerLatest.tsx";
import { TowerOfficial } from "./TowerOfficial.tsx";

type View = "latest" | "official";

type TimingTowerProps = {
  session: Session;
  kind: SessionKind;
  lapIndex: LapIndex | null;
  copy: F1Copy;
};

const ID = "f1rc-tower";
const OFFICIAL_MISSING_ID = "f1rc-tower-official-missing";

export function TimingTower({ session, kind, lapIndex, copy }: TimingTowerProps) {
  const { tower, states } = copy;
  const clock = useReplayClock();
  const reduced = useReducedMotion();
  const entered = useRef(false);
  useEffect(() => {
    entered.current = true;
  }, []);
  const replay = useReplayState();
  const time = replay?.time ?? Infinity;
  const intervalsRequested = recordsIntervals(kind);
  // Shared with the workspace. The circuit's calls are already queued ahead of these.
  const drivers = useDrivers(session.key);
  const positions = usePositions(session.key);
  const intervals = useIntervals(intervalsRequested ? session.key : null);
  const laps = useLaps(session.key);
  const results = useSessionResults(session.key);
  const driversRetry = useRetry(drivers);
  const positionsRetry = useRetry(positions);
  const intervalsRetry = useRetry(intervals);
  const lapsRetry = useRetry(laps);
  const [view, setView] = useState<View>("latest");

  const officialMissing = results.isSuccess && results.data.length === 0;
  const shown: View = officialMissing ? "latest" : view;
  // Both views need the driver list; only the replay order needs positions.
  const failure = driversRetry.failed
    ? driversRetry
    : shown === "latest" && positionsRetry.failed
      ? positionsRetry
      : null;

  const positionsAt = useMemo(
    () => (positions.data ? latestAt(positions.data, time) : null),
    [positions.data, time],
  );
  const intervalsAt = useMemo(
    () => (intervals.data ? latestAt(intervals.data, time) : null),
    [intervals.data, time],
  );
  const lapsAt = useMemo(() => (lapIndex ? lapSummariesAt(lapIndex, time) : null), [lapIndex, time]);
  // The order shows as soon as it is known; interval and lap columns join as they load.
  const rows = useMemo(
    () =>
      drivers.data && positionsAt
        ? buildLatestOrder(drivers.data, positionsAt, intervalsAt, lapsAt)
        : null,
    [drivers.data, positionsAt, intervalsAt, lapsAt],
  );
  const columns = towerColumns(kind, intervals.data ?? null, lapIndex);
  const roster = useMemo(() => driverIndex(drivers.data), [drivers.data]);
  const { notice, hot, overtaking } = useOvertakeWatch(session.key, roster);
  const officialPlace = useMemo(() => {
    const places = new Map<number, number>();
    for (const entry of results.data ?? []) {
      if (entry.position !== null) places.set(entry.driverNumber, entry.position);
    }
    return places;
  }, [results.data]);

  const status = failure
    ? states.error
    : shown === "official"
      ? queryStatus(results, copy, (list) => tower.count(list.length))
      : rows
        ? tower.count(rows.length)
        : states.loading;
  const note = clock ? tower.replayNote : tower.latestNote;

  function body() {
    if (failure) return <QueryError retry={failure} copy={copy} />;
    if (shown === "official") {
      if (!drivers.isSuccess) return <Skeleton rows={10} />;
      return (
        <TowerOfficial
          results={results}
          drivers={drivers.data}
          kind={kind}
          caption={clock ? tower.officialStatic : tower.officialSource}
          copy={copy}
          labelledBy={`${ID}-heading`}
        />
      );
    }
    if (!rows || !positions.data || !positionsAt) return <Skeleton rows={10} />;
    return (
      <TowerLatest
        rows={rows}
        columns={columns}
        gmtOffset={session.gmtOffset}
        through={updatedThrough(positionsAt, intervalsAt)}
        replaying={clock !== null}
        noPositions={positions.data.byDriver.size === 0}
        intervals={intervalsRequested ? { query: intervals, retry: intervalsRetry } : null}
        laps={{ query: laps, retry: lapsRetry }}
        selection={
          clock && replay
            ? {
                selected: replay.selected,
                toggle: (driver) => clock.select(replay.selected === driver ? null : driver),
              }
            : null
        }
        copy={copy}
        labelledBy={`${ID}-heading`}
        moving={hot}
        overtaking={overtaking}
        officialPlace={officialPlace}
      />
    );
  }

  return (
    <Panel
      id={ID}
      heading={tower.heading}
      status={status}
      statusError={failure !== null || (shown === "official" && results.isError)}
      index="03"
      className="f1rc-area-tower f1rc-panel--tower"
      footer={
        <p className="f1rc-panel__note">
          {shown === "official"
            ? tower.officialNote
            : columns.intervals
              ? `${note} ${tower.intervalsNote}`
              : note}
        </p>
      }
    >
      <div className="f1rc-toolbar">
        <MotionConfig reducedMotion="user">
        <div role="group" aria-label={tower.views} className="f1rc-segmented">
          <button
            type="button"
            className="f1rc-segmented__option"
            aria-pressed={shown === "latest"}
            onClick={() => setView("latest")}
          >
            {shown === "latest" ? (
              <motion.div className="f1rc-segmented__mark" layoutId="f1rc-tower-view" />
            ) : null}
            {clock ? tower.replayOrder : tower.latest}
          </button>
          <button
            type="button"
            className="f1rc-segmented__option"
            aria-pressed={shown === "official"}
            aria-disabled={officialMissing || undefined}
            aria-describedby={officialMissing ? OFFICIAL_MISSING_ID : undefined}
            onClick={() => {
              if (!officialMissing) setView("official");
            }}
          >
            {shown === "official" ? (
              <motion.div className="f1rc-segmented__mark" layoutId="f1rc-tower-view" />
            ) : null}
            {tower.official}
          </button>
        </div>
        </MotionConfig>
        {officialMissing ? (
          <p id={OFFICIAL_MISSING_ID} className="f1rc-toolbar__note">
            {tower.officialMissing}
          </p>
        ) : null}
      </div>
      <div className="f1rc-tower__stage">
        {notice ? (
          <p className="f1rc-exchange" role="status">
            <span className="f1rc-exchange__kicker">
              {notice.kind === "pass" && notice.count <= 2 ? copy.exchange.kickerPass : copy.exchange.kickerChange}
            </span>
            <span className="f1rc-exchange__line">
              {notice.count > 2
                ? copy.exchange.several(notice.count)
                : notice.kind === "pass"
                  ? copy.exchange.pass(notice.overtaker, notice.overtaken)
                  : copy.exchange.neutral(notice.overtaker, notice.overtaken)}
            </span>
            {notice.count <= 2 && notice.position > 0 ? (
              <span className="f1rc-exchange__place">
                {copy.exchange.place(notice.position + 1)} → {copy.exchange.place(notice.position)}
              </span>
            ) : null}
          </p>
        ) : null}
        <motion.div
          key={shown}
          initial={reduced || !entered.current ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          {body()}
        </motion.div>
      </div>
    </Panel>
  );
}

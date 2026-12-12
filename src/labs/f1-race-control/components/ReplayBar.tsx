import { useSyncExternalStore } from "react";
import type { Driver, Session } from "../api/models.ts";
import { getThrottleSnapshot, subscribeThrottle, type ThrottleSnapshot } from "../api/throttle.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatDecimal } from "../lib/format.ts";
import type { LapIndex } from "../lib/lapIndex.ts";
import { errorMessage, type RetryState } from "../lib/queryStatus.ts";
import type { ReplayRange } from "../lib/replayRange.ts";
import { isRaceLike, type SessionKind } from "../lib/sessionKind.ts";
import { SEEK_STEP_MS, SPEEDS } from "../replay/clock.ts";
import { type ReplayView, useReplayClock, useReplayView } from "../replay/ReplayContext.ts";
import { useLoadedWindows } from "../replay/useLocationFeed.ts";
import { useTimelineMarks } from "../replay/useTimelineMarks.ts";
import { InstrumentSelect } from "./menu/InstrumentSelect.tsx";
import { Panel } from "./Panel.tsx";
import { RetryButton, Skeleton } from "./QueryBoundary.tsx";
import { ReplayJumps } from "./ReplayJumps.tsx";
import { ReplayTimeline } from "./ReplayTimeline.tsx";

type ReplayBarProps = {
  session: Session;
  kind: SessionKind;
  range: ReplayRange | null;
  lapIndex: LapIndex | null;
  /** The data that could place the replay is still loading. */
  pending: boolean;
  /** Car positions for the map; null while the map isn't drawing. */
  location: LocationStatus | null;
  roster: Map<number, Driver>;
  copy: F1Copy;
};

type LocationStatus = { failed: boolean; retry: RetryState };

const SPEED_ID = "f1rc-replay-speed";

/** Discrete states only, so the live region never narrates playback. */
function statusText(
  view: ReplayView,
  throttle: ThrottleSnapshot,
  location: LocationStatus | null,
  copy: F1Copy,
): string {
  const { replay } = copy;
  if (location?.failed) return `${replay.locationFailed} ${errorMessage(location.retry.error, copy)}`;
  if (throttle.coolingDown) return replay.rateLimited;
  if (view.buffering) return throttle.waitingForBudget ? replay.pacing : replay.buffering;
  if (!view.playing && view.pausedBy === "hidden") return replay.pausedHidden;
  if (view.time >= view.end) return replay.ended;
  return "";
}

export function ReplayBar({
  session,
  kind,
  range,
  lapIndex,
  pending,
  location,
  roster,
  copy,
}: ReplayBarProps) {
  const { replay, locale } = copy;
  const raceLike = isRaceLike(kind);
  const clock = useReplayClock();
  const view = useReplayView(lapIndex, raceLike);
  const throttle = useSyncExternalStore(subscribeThrottle, getThrottleSnapshot);
  const selected = view?.selected ?? null;
  const marks = useTimelineMarks(
    session.key,
    lapIndex,
    raceLike,
    selected,
    view?.start ?? 0,
    view?.end ?? 0,
  );
  const loaded = useLoadedWindows(session.key);

  if (!clock || !view || !range) {
    return (
      <Panel id="f1rc-replay" heading={replay.heading} index="01" className="f1rc-area-replay f1rc-panel--instrument">
        {pending ? <Skeleton rows={2} /> : <p className="f1rc-note">{replay.unavailable}</p>}
      </Panel>
    );
  }

  const atStart = view.time <= view.start;
  const atEnd = view.time >= view.end;
  const code = selected === null ? null : (roster.get(selected)?.acronym ?? `#${selected}`);
  const lapNote = !lapIndex
    ? null
    : raceLike
      ? replay.lapRefLeader
      : code
        ? replay.lapRefDriver(code)
        : replay.lapRefNone;
  // aria-disabled rather than disabled, so a button keeps focus when it stops applying.
  const control = (label: string, disabled: boolean, action: () => void, primary = false) => (
    <button
      type="button"
      className={primary ? "f1rc-button f1rc-replay__play" : "f1rc-button"}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) action();
      }}
    >
      {label}
    </button>
  );

  return (
    <Panel id="f1rc-replay" heading={replay.heading} index="01" className="f1rc-area-replay f1rc-panel--instrument">
      <div className="f1rc-replay">
        <div className="f1rc-replay__bar">
          <div className="f1rc-replay__transport">
            {control(replay.toStart, atStart, () => clock.seek(view.start))}
            {control(replay.back, atStart, () => clock.seekBy(-SEEK_STEP_MS))}
            {control(
              view.playing ? replay.pause : replay.play,
              !view.playing && atEnd,
              clock.toggle,
              true,
            )}
            {control(replay.forward, atEnd, () => clock.seekBy(SEEK_STEP_MS))}
            {control(replay.toLatest, view.time >= range.latestAvailable, () =>
              clock.seek(range.latestAvailable),
            )}
          </div>
          <div className="f1rc-replay__speed">
            <span id={`${SPEED_ID}-label`} className="f1rc-field__label">
              {replay.speed}
            </span>
            <InstrumentSelect
              id={SPEED_ID}
              className="f1rc-pills--speed"
              labelledBy={`${SPEED_ID}-label`}
              value={String(view.speed)}
              placeholder={replay.speed}
              options={SPEEDS.map((speed) => ({
                value: String(speed),
                label: replay.speedOption(formatDecimal(locale, speed, speed % 1 ? 1 : 0)),
              }))}
              onChange={(next) => {
                const speed = SPEEDS.find((option) => option === Number(next));
                if (speed !== undefined) clock.setSpeed(speed);
              }}
            />
          </div>
        </div>
        <ReplayJumps
          marks={marks}
          lapIndex={lapIndex}
          selected={selected}
          roster={roster}
          gmtOffset={session.gmtOffset}
          now={view.time}
          currentLap={view.lap}
          raceLike={raceLike}
          lapsEmpty={lapIndex && !raceLike && selected === null ? replay.lapRefNone : replay.jumpNone}
          onSeek={clock.seek}
          copy={copy}
        />
        <ReplayTimeline
          view={view}
          clock={clock}
          gmtOffset={session.gmtOffset}
          lapIndex={lapIndex}
          raceLike={raceLike}
          marks={marks}
          loaded={loaded}
          lapNote={lapNote}
          copy={copy}
        />
        <div className="f1rc-replay__status">
          <p role="status">{statusText(view, throttle, location, copy)}</p>
          {location?.failed ? (
            <RetryButton retry={location.retry} copy={copy} className="f1rc-text-button" />
          ) : null}
        </div>
      </div>
    </Panel>
  );
}

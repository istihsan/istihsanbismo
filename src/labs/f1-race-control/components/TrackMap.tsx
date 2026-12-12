import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Driver, Session } from "../api/models.ts";
import { usePositions } from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import { latestAt } from "../lib/timeIndex.ts";
import { useReducedMotion } from "../lib/useReducedMotion.ts";
import type { ReplayClock, ReplayState } from "../replay/clock.ts";
import { useReplayState } from "../replay/ReplayContext.ts";
import type { LocationFeed } from "../replay/useLocationFeed.ts";
import type { TrackGeometry } from "../replay/useTrackGeometry.ts";
import { Panel } from "./Panel.tsx";
import { RetryButton, Skeleton } from "./QueryBoundary.tsx";
import { TrackMarkers } from "./TrackMarkers.tsx";
import { TrackOutline } from "./TrackOutline.tsx";
import { TrackTooltip } from "./TrackTooltip.tsx";
import { TrackTrail } from "./TrackTrail.tsx";

const MULTIVIEWER_URL = "https://multiviewer.app/";
const TOOLTIP_ID = "f1rc-map-tooltip";

type Ready = Extract<TrackGeometry, { status: "ready" }>;

type TrackMapProps = {
  session: Session;
  geometry: TrackGeometry;
  feed: LocationFeed;
  clock: ReplayClock;
  roster: Map<number, Driver>;
  copy: F1Copy;
};

/** The circuit with every car at replay time. Selecting a car here selects its tower row. */
export function TrackMap({ session, geometry, feed, clock, roster, copy }: TrackMapProps) {
  const { map } = copy;
  const state = useReplayState();
  const ready = geometry.status === "ready" ? geometry : null;

  function body() {
    if (ready && state) {
      return (
        <TrackFrame
          session={session}
          geometry={ready}
          feed={feed}
          clock={clock}
          state={state}
          roster={roster}
          copy={copy}
        />
      );
    }
    if (geometry.status === "unavailable") {
      return (
        <div className="f1rc-error">
          <p className="f1rc-error__text">{map.geometryUnavailable}</p>
          {geometry.retry ? (
            <RetryButton retry={geometry.retry} copy={copy} className="f1rc-button" />
          ) : null}
        </div>
      );
    }
    return (
      <>
        <p className="f1rc-note">{map.geometryLoading}</p>
        <Skeleton rows={4} />
      </>
    );
  }

  const selected = state?.selected ?? null;
  const footer = ready ? (
    <>
      {selected !== null ? (
        <p className="f1rc-map__selected">
          <span className="f1rc-field__label">{map.selected}</span>
          <span>{roster.get(selected)?.fullName ?? `#${selected}`}</span>
          <button type="button" className="f1rc-text-button" onClick={() => clock.select(null)}>
            {map.clearSelection}
          </button>
        </p>
      ) : null}
      <p className="f1rc-panel__note">
        {ready.source.kind === "multiviewer" ? (
          <>
            {map.sourceMultiViewer.lead}{" "}
            <a href={MULTIVIEWER_URL} target="_blank" rel="noopener noreferrer">
              {map.sourceMultiViewer.name}
            </a>
            . {map.sourceMultiViewer.positions}
          </>
        ) : (
          map.sourceTrace(ready.source.car, ready.source.lap)
        )}{" "}
        {map.keyboardHint}
      </p>
    </>
  ) : undefined;

  return (
    <Panel
      id="f1rc-map"
      heading={map.heading}
      status={ready ? (ready.name ?? session.circuitName ?? undefined) : undefined}
      statusLive={false}
      index="02"
      className="f1rc-area-map f1rc-panel--stage"
      footer={footer}
    >
      {body()}
    </Panel>
  );
}

/** A request in flight, a retry included, reads as loading; the bar carries the error and its Retry. */
function MapNotice({ feed, usable, copy }: { feed: LocationFeed; usable: boolean; copy: F1Copy }) {
  const text =
    feed.loading || feed.current.isFetching
      ? copy.replay.buffering
      : feed.failed
        ? copy.replay.locationFailed
        : usable
          ? null
          : copy.map.noLocation;
  return text ? <p className="f1rc-map__notice">{text}</p> : null;
}

type TrackFrameProps = {
  session: Session;
  geometry: Ready;
  feed: LocationFeed;
  clock: ReplayClock;
  state: ReplayState;
  roster: Map<number, Driver>;
  copy: F1Copy;
};

/** Keeps the drawing's aspect ratio, and measures it so markers stay one pixel size at any width. */
function TrackFrame({ session, geometry, feed, clock, state, roster, copy }: TrackFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [markers] = useState(() => new Map<number, SVGGElement>());
  const [unitsPerPx, setUnitsPerPx] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const { projection } = geometry;
  const series = usePositions(session.key).data;

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const width = svg.getBoundingClientRect().width;
      if (width > 0) setUnitsPerPx(projection.viewBoxWidth / width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [projection]);

  const positions = useMemo(
    () =>
      new Map(
        (series ? latestAt(series, state.time).records : []).map(
          (record) => [record.driverNumber, record.position] as const,
        ),
      ),
    [series, state.time],
  );

  const reducedMotion = useReducedMotion();
  const selectedColour =
    state.selected === null ? null : (roster.get(state.selected)?.teamColour ?? null);

  return (
    <div
      ref={frameRef}
      className="f1rc-map__frame"
      style={{ "--f1-map-aspect": projection.aspect } as CSSProperties}
    >
      <svg
        ref={svgRef}
        className="f1rc-map__svg"
        viewBox={projection.viewBox}
        preserveAspectRatio="xMidYMid meet"
      >
        {unitsPerPx > 0 ? (
          <>
            <TrackOutline geometry={geometry} unitsPerPx={unitsPerPx} copy={copy} />
            {state.selected !== null && !reducedMotion ? (
              <TrackTrail
                driver={state.selected}
                colour={selectedColour}
                projection={projection}
                chunksAt={feed.chunksAt}
                clock={clock}
              />
            ) : null}
            <TrackMarkers
              projection={projection}
              unitsPerPx={unitsPerPx}
              feed={feed}
              clock={clock}
              markers={markers}
              roster={roster}
              positions={positions}
              selected={state.selected}
              active={active}
              onActive={setActive}
              tooltipId={TOOLTIP_ID}
              reducedMotion={reducedMotion}
              copy={copy}
            />
          </>
        ) : null}
      </svg>
      <TrackTooltip
        id={TOOLTIP_ID}
        frame={frameRef}
        markers={markers}
        active={active}
        roster={roster}
        positions={positions}
        time={state.time}
        clock={clock}
        reducedMotion={reducedMotion}
        copy={copy}
      />
      <MapNotice feed={feed} usable={state.locationUsable} copy={copy} />
    </div>
  );
}

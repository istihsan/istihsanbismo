import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Driver, Session } from "../../api/models.ts";
import { useStints } from "../../api/queries.ts";
import { useCarData } from "../../api/telemetry.ts";
import { SupersededRequest } from "../../api/throttle.ts";
import type { F1Copy } from "../../i18n/index.ts";
import {
  clampBox,
  defaultOrigin,
  floatSize,
  maxBox,
  minOrigin,
  nearestSheet,
  readPlace,
  sheetHeight,
  writePlace,
  type Layout,
} from "../../lib/comparisonPlace.ts";
import type { LapIndex } from "../../lib/lapIndex.ts";
import { useRetry } from "../../lib/queryStatus.ts";
import {
  preferredLap,
  sampleAtProgress,
  samplesInLap,
  stintForLap,
  traceColour,
  windowForLap,
} from "../../lib/telemetry.ts";
import { useReducedMotion } from "../../lib/useReducedMotion.ts";
import { Swatch } from "../DriverIdentity.tsx";
import { DriverPicker } from "../menu/DriverPicker.tsx";
import { InstrumentSelect } from "../menu/InstrumentSelect.tsx";
import { QueryError } from "../QueryBoundary.tsx";
import { LapPicker } from "./LapPicker.tsx";
import { TelemetryCharts, type ChartGroup, type TelemetrySeries } from "./TelemetryCharts.tsx";
import { TelemetryReadout } from "./TelemetryReadout.tsx";
import { TelemetrySummary } from "./TelemetrySummary.tsx";

const EMPTY: never[] = [];
const COLOUR_A = "#e9ebee";
const COLOUR_B = "#f2b84b";
const NARROW = "(max-width: 720px)";

type TelemetryComparisonWindowProps = {
  open: boolean;
  signal: number;
  onClose: () => void;
  session: Session;
  lapIndex: LapIndex | null;
  lapsPending: boolean;
  roster: Map<number, Driver>;
  seedDriver: number | null;
  seedLap: number | null;
  copy: F1Copy;
};

function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(NARROW);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

function useViewport(): { vw: number; vh: number } {
  const [size, setSize] = useState(() => ({ vw: window.innerWidth, vh: window.innerHeight }));
  useEffect(() => {
    const apply = () => setSize({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);
  return size;
}

function host(): HTMLElement {
  return document.querySelector(".f1rc-session") ?? document.querySelector(".f1rc") ?? document.body;
}

function nameOf(driver: Driver | undefined, number: number): string {
  return driver?.acronym ?? `#${number}`;
}

function Icon({ kind }: { kind: "min" | "max" | "restore" | "reset" | "close" | "arrow" | "swap" }) {
  return (
    <svg className="f1rc-compare__glyph" viewBox="0 0 14 14" aria-hidden="true">
      {kind === "min" ? <path d="M2 7h10" /> : null}
      {kind === "max" ? <rect x="2.5" y="2.5" width="9" height="9" /> : null}
      {kind === "restore" ? (
        <>
          <path d="M4 5.5h6.5V12H4z" />
          <path d="M3.5 2.5H10V4" />
        </>
      ) : null}
      {kind === "reset" ? <path d="M3 3l8 8M7 11h4V7" /> : null}
      {kind === "close" ? <path d="M3 3l8 8M11 3L3 11" /> : null}
      {kind === "arrow" ? <path d="M2 7h8M7 4l3 3-3 3" /> : null}
      {kind === "swap" ? <path d="M2 4h8M8 2l2 2-2 2M12 10H4M6 8L4 10l2 2" /> : null}
    </svg>
  );
}

/**
 * Non-modal comparison. It keeps its own cursor and does not move the replay clock.
 * Closing hides it; the selected drivers and laps stay until the page is left.
 */
export function TelemetryComparisonWindow({
  open,
  signal,
  onClose,
  session,
  lapIndex,
  lapsPending,
  roster,
  seedDriver,
  seedLap,
  copy,
}: TelemetryComparisonWindowProps) {
  const text = copy.telemetry;
  const reduced = useReducedMotion();
  const narrow = useNarrow();
  const { vw, vh } = useViewport();
  const stints = useStints(session.key);
  const stored = useRef(readPlace());
  const [x, setX] = useState(() => stored.current?.x ?? defaultOrigin(window.innerWidth, window.innerHeight).x);
  const [y, setY] = useState(() => stored.current?.y ?? defaultOrigin(window.innerWidth, window.innerHeight).y);
  const [layout, setLayout] = useState<Layout>(stored.current?.maximized ? "max" : "float");
  const [driverA, setDriverA] = useState<number | null>(null);
  const [other, setOther] = useState<number | null>(null);
  const [lapA, setLapA] = useState<number | null>(null);
  const [lapB, setLapB] = useState<number | null>(null);
  const [group, setGroup] = useState<Exclude<ChartGroup, "all" | "drs">>("speed");
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [liveHeight, setLiveHeight] = useState<number | null>(null);
  const [reveal, setReveal] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const beforeMin = useRef<Layout>("float");
  const placeBeforeMin = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{ id: number; dx: number; dy: number; moved: boolean } | null>(null);
  const sheet = useRef<{ id: number; y: number; h: number } | null>(null);
  const liveRef = useRef<number | null>(null);
  const otherReady = useRef(false);
  const seeded = useRef(false);
  const moved = useRef(false);
  const seenSignal = useRef(signal);

  const cars = useMemo(() => {
    const numbers = new Set<number>(roster.keys());
    if (lapIndex) for (const number of lapIndex.byDriver.keys()) numbers.add(number);
    return [...numbers].sort((a, b) => a - b);
  }, [roster, lapIndex]);

  useEffect(() => {
    if (!open || seeded.current || seedDriver === null) return;
    seeded.current = true;
    setDriverA((current) => current ?? seedDriver);
  }, [open, seedDriver]);

  useEffect(() => {
    if (!open || otherReady.current || driverA === null || other !== null) return;
    const next = cars.find((car) => car !== driverA);
    if (next === undefined) return;
    otherReady.current = true;
    setOther(next);
  }, [open, driverA, other, cars]);

  const lapsA = driverA !== null && lapIndex ? (lapIndex.byDriver.get(driverA) ?? EMPTY) : EMPTY;
  const lapsB = other !== null && lapIndex ? (lapIndex.byDriver.get(other) ?? EMPTY) : EMPTY;

  useEffect(() => {
    if (!open || driverA === null) return;
    const around = driverA === seedDriver ? seedLap : null;
    setLapA((current) =>
      current !== null && lapsA.some((lap) => lap.lapNumber === current) ? current : preferredLap(lapsA, around),
    );
  }, [open, driverA, lapsA, seedDriver, seedLap]);

  useEffect(() => {
    if (!open || other === null || lapA === null) return;
    setLapB((current) =>
      current !== null && lapsB.some((lap) => lap.lapNumber === current) ? current : preferredLap(lapsB, lapA),
    );
  }, [open, other, lapsB, lapA]);

  const windowA = useMemo(() => (lapA === null ? null : windowForLap(lapsA, lapA)), [lapsA, lapA]);
  const windowB = useMemo(() => (lapB === null ? null : windowForLap(lapsB, lapB)), [lapsB, lapB]);
  const primary = useCarData(
    open ? session.key : null,
    open ? driverA : null,
    open ? lapA : null,
    open && windowA ? { from: windowA.queryFrom, to: windowA.queryTo } : null,
    "normal",
  );
  const secondary = useCarData(
    open ? session.key : null,
    open ? other : null,
    open ? lapB : null,
    open && windowB ? { from: windowB.queryFrom, to: windowB.queryTo } : null,
    "normal",
  );
  const shownA = useMemo(() => (primary.data && windowA ? samplesInLap(primary.data, windowA) : EMPTY), [primary.data, windowA]);
  const shownB = useMemo(() => (secondary.data && windowB ? samplesInLap(secondary.data, windowB) : EMPTY), [secondary.data, windowB]);
  const retryA = useRetry(primary);
  const retryB = useRetry(secondary);
  const infoA = driverA === null ? undefined : roster.get(driverA);
  const infoB = other === null ? undefined : roster.get(other);
  const series = useMemo(() => {
    const list: TelemetrySeries[] = [];
    if (windowA && shownA.length > 0 && driverA !== null) {
      list.push({ samples: shownA, window: windowA, colour: traceColour(infoA?.teamColour ?? null) ?? COLOUR_A, dashed: false });
    }
    if (windowB && shownB.length > 0 && other !== null) {
      list.push({ samples: shownB, window: windowB, colour: traceColour(infoB?.teamColour ?? null) ?? COLOUR_B, dashed: true });
    }
    return list;
  }, [windowA, windowB, shownA, shownB, driverA, other, infoA, infoB]);

  useEffect(() => {
    if (signal === seenSignal.current) return;
    seenSignal.current = signal;
    if (!open) return;
    setLayout((current) => (current === "min" ? (beforeMin.current === "max" ? "max" : "float") : current));
    const saved = placeBeforeMin.current;
    if (saved) {
      placeBeforeMin.current = null;
      setX(saved.x);
      setY(saved.y);
    }
    titleRef.current?.focus();
  }, [signal, open]);

  useEffect(() => {
    setReveal(true);
    const timer = window.setTimeout(() => setReveal(false), 180);
    return () => window.clearTimeout(timer);
  }, [group]);

  function persist(nextX: number, nextY: number, nextLayout: Layout) {
    writePlace({ x: nextX, y: nextY, maximized: nextLayout === "max" });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-no-drag]")) return;
    if (target.closest("button, a, input, textarea") && !target.closest(".f1rc-compare__tab")) return;
    moved.current = false;
    if (!narrow && layout === "max") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (narrow) {
      const height = liveHeight ?? (layout === "min" ? 52 : sheetHeight(layout, vh));
      sheet.current = { id: event.pointerId, y: event.clientY, h: height };
    } else {
      drag.current = { id: event.pointerId, dx: event.clientX - x, dy: event.clientY - y, moved: false };
    }
    setDragging(true);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (sheet.current?.id === event.pointerId) {
      const next = Math.min(vh * 0.85, Math.max(52, sheet.current.h - (event.clientY - sheet.current.y)));
      if (Math.abs(next - sheet.current.h) > 8) moved.current = true;
      liveRef.current = next;
      setLiveHeight(next);
      return;
    }
    if (drag.current?.id !== event.pointerId) return;
    const nextX = event.clientX - drag.current.dx;
    const nextY = event.clientY - drag.current.dy;
    if (Math.abs(nextX - x) > 3 || Math.abs(nextY - y) > 3) {
      drag.current.moved = true;
      moved.current = true;
    }
    setX(nextX);
    setY(nextY);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    if (sheet.current?.id === event.pointerId) {
      const height = liveRef.current ?? liveHeight ?? sheet.current.h;
      const next = nearestSheet(height, vh);
      sheet.current = null;
      liveRef.current = null;
      setLiveHeight(null);
      setDragging(false);
      setLayout(next);
      if (next === "min") tabRef.current?.focus();
      return;
    }
    if (drag.current?.id !== event.pointerId) return;
    const nextX = event.clientX - drag.current.dx;
    const nextY = event.clientY - drag.current.dy;
    drag.current = null;
    setDragging(false);
    setX(nextX);
    setY(nextY);
    if (layout !== "min") persist(nextX, nextY, layout);
  }

  function nudge(event: React.KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return;
    const step = event.shiftKey ? 48 : 16;
    if (narrow) {
      if (event.key === "ArrowUp") setLayout((current) => (current === "min" ? "float" : "max"));
      else if (event.key === "ArrowDown") setLayout((current) => (current === "max" ? "float" : "min"));
      else return;
      event.preventDefault();
      return;
    }
    if (layout === "max") return;
    const delta =
      event.key === "ArrowLeft" ? [-step, 0] : event.key === "ArrowRight" ? [step, 0] : event.key === "ArrowUp" ? [0, -step] : event.key === "ArrowDown" ? [0, step] : null;
    if (!delta) return;
    event.preventDefault();
    const nextX = x + delta[0];
    const nextY = y + delta[1];
    setX(nextX);
    setY(nextY);
    if (layout !== "min") persist(nextX, nextY, layout);
  }

  function parkMin() {
    if (layout === "min") return;
    beforeMin.current = layout;
    placeBeforeMin.current = { x, y };
    const origin = minOrigin(vw, vh);
    setX(origin.x);
    setY(origin.y);
    setLayout("min");
  }

  function minimize() {
    parkMin();
    tabRef.current?.focus();
  }

  function restoreFromMin() {
    if (moved.current) {
      moved.current = false;
      return;
    }
    const saved = placeBeforeMin.current;
    if (saved) {
      placeBeforeMin.current = null;
      setX(saved.x);
      setY(saved.y);
    }
    const next = beforeMin.current === "max" ? "max" : "float";
    setLayout(next);
    titleRef.current?.focus();
  }

  function toggleMax() {
    const next = layout === "max" ? "float" : "max";
    setLayout(next);
    persist(x, y, next);
  }

  function resetPlace() {
    const origin = defaultOrigin(vw, vh);
    setX(origin.x);
    setY(origin.y);
    setLayout("float");
    persist(origin.x, origin.y, "float");
  }

  if (!open) return null;

  const size = floatSize(vw, vh);
  const floating = clampBox(x, y, size.width, size.height, vw, vh);
  const expanded = maxBox(vw, vh);
  const tab = clampBox(x, y, 320, 56, vw, vh);
  const box =
    layout === "max" ? expanded : layout === "min" ? { x: tab.x, y: tab.y, width: 320, height: 56 } : { ...floating, width: size.width, height: size.height };
  const style = narrow
    ? liveHeight !== null
      ? { height: liveHeight }
      : layout === "min"
        ? undefined
        : { height: sheetHeight(layout, vh) }
    : { left: box.x, top: box.y, width: box.width, height: box.height };

  const loadingA = Boolean(driverA !== null && windowA && !primary.data && (primary.isFetching || primary.error instanceof SupersededRequest));
  const loadingB = Boolean(other !== null && windowB && !secondary.data && (secondary.isFetching || secondary.error instanceof SupersededRequest));
  const failedA = primary.isError && !(primary.error instanceof SupersededRequest);
  const failedB = secondary.isError && !(secondary.error instanceof SupersededRequest);
  const lapRecordA = lapsA.find((lap) => lap.lapNumber === lapA) ?? null;
  const lapRecordB = lapsB.find((lap) => lap.lapNumber === lapB) ?? null;
  const readingA = windowA ? sampleAtProgress(shownA, windowA, hover ?? 0) : null;
  const readingB = windowB ? sampleAtProgress(shownB, windowB, hover ?? 0) : null;
  const pair = driverA !== null && other !== null ? `${nameOf(infoA, driverA)}  ${nameOf(infoB, other)}` : text.windowTitle;

  const controls = (
    <div className="f1rc-compare__controls" data-no-drag>
      <button type="button" className="f1rc-compare__icon" aria-label={text.minimize} onClick={minimize}>
        <Icon kind="min" />
      </button>
      <button type="button" className="f1rc-compare__icon" aria-label={layout === "max" ? text.restore : text.maximize} onClick={toggleMax}>
        <Icon kind={layout === "max" ? "restore" : "max"} />
      </button>
      <button type="button" className="f1rc-compare__icon" aria-label={text.resetPlace} onClick={resetPlace}>
        <Icon kind="reset" />
      </button>
      <button type="button" className="f1rc-compare__icon f1rc-compare__icon--close" aria-label={text.close} onClick={onClose}>
        <Icon kind="close" />
      </button>
    </div>
  );

  return createPortal(
    <section
      className={`f1rc-compare f1rc-compare--${layout}${dragging ? " is-dragging" : ""}${reduced ? " is-still" : ""}`}
      style={style}
      role="region"
      aria-label={text.windowTitle}
    >
      <div
        className="f1rc-compare__bar"
        ref={titleRef}
        tabIndex={0}
        role="group"
        aria-label={text.dragHint}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={nudge}
      >
        <span className="f1rc-compare__grip" aria-hidden="true" />
        {layout === "min" ? (
          <button ref={tabRef} type="button" className="f1rc-compare__tab" onClick={restoreFromMin}>
            <Swatch colour={infoA?.teamColour ?? null} />
            <span>{driverA !== null ? nameOf(infoA, driverA) : text.driverA}</span>
            <Icon kind="swap" />
            <Swatch colour={infoB?.teamColour ?? null} />
            <span>{other !== null ? nameOf(infoB, other) : text.driverB}</span>
          </button>
        ) : (
          <div className="f1rc-compare__title">
            <h2>{text.windowTitle}</h2>
            <p>{pair}</p>
          </div>
        )}
        {controls}
      </div>
      {layout === "min" ? null : (
        <div className="f1rc-compare__body">
          <div className="f1rc-compare__drivers">
            <div className="f1rc-telemetry__field f1rc-compare__side">
              <span id="f1rc-compare-a-label" className="f1rc-field__label">{text.driverA}</span>
              <DriverPicker
                id="f1rc-compare-driver-a"
                describedBy="f1rc-compare-a-label"
                cars={cars}
                drivers={roster}
                car={driverA}
                emptyLabel={text.driverA}
                copy={copy}
                onChange={(number) => {
                  setDriverA(number);
                  if (number !== null && number === other) {
                    setOther(cars.find((car) => car !== number) ?? null);
                    setLapB(null);
                  }
                }}
              />
              {driverA !== null ? (
                <p className="f1rc-compare__who">
                  <Swatch colour={infoA?.teamColour ?? null} />
                  <span className="f1rc-telemetry__num">{driverA}</span>
                  <span>{infoA?.fullName ?? nameOf(infoA, driverA)}</span>
                  {infoA?.teamName ? <span className="f1rc-telemetry__team">{infoA.teamName}</span> : null}
                </p>
              ) : null}
              <LapPicker id="f1rc-compare-lap-a" laps={lapsA} value={lapA} copy={text} onChange={setLapA} />
            </div>
            <div className="f1rc-compare__swap">
              <button
                type="button"
                className="f1rc-text-button"
                disabled={driverA === null || other === null}
                onClick={() => {
                  if (driverA === null || other === null) return;
                  setDriverA(other);
                  setOther(driverA);
                  setLapA(lapB);
                  setLapB(lapA);
                }}
              >
                {text.swap}
              </button>
            </div>
            <div className="f1rc-telemetry__field f1rc-compare__side">
              <span id="f1rc-compare-b-label" className="f1rc-field__label">{text.driverB}</span>
              <DriverPicker
                id="f1rc-compare-driver-b"
                describedBy="f1rc-compare-b-label"
                cars={cars.filter((car) => car !== driverA)}
                drivers={roster}
                car={other}
                emptyLabel={text.driverB}
                copy={copy}
                onChange={(number) => {
                  otherReady.current = true;
                  if (number !== driverA) setOther(number);
                }}
              />
              {other !== null ? (
                <p className="f1rc-compare__who">
                  <Swatch colour={infoB?.teamColour ?? null} />
                  <span className="f1rc-telemetry__num">{other}</span>
                  <span>{infoB?.fullName ?? nameOf(infoB, other)}</span>
                  {infoB?.teamName ? <span className="f1rc-telemetry__team">{infoB.teamName}</span> : null}
                </p>
              ) : (
                <p className="f1rc-note">{text.secondPrompt}</p>
              )}
              <LapPicker id="f1rc-compare-lap-b" laps={lapsB} value={lapB} copy={text} onChange={setLapB} />
            </div>
          </div>
          <p className="f1rc-telemetry__align">{text.aligned}</p>
          <div className="f1rc-compare__groups">
            <span id="f1rc-compare-group" className="f1rc-field__label">{text.chartGroup}</span>
            <InstrumentSelect
              id="f1rc-compare-charts"
              labelledBy="f1rc-compare-group"
              value={group}
              placeholder={text.speed}
              options={[
                { value: "speed", label: text.speed },
                { value: "inputs", label: text.inputs },
                { value: "powertrain", label: text.powertrain },
              ]}
              onChange={(value) => setGroup(value as Exclude<ChartGroup, "all" | "drs">)}
              className="f1rc-pills--wrap"
              layoutMark={false}
            />
          </div>
          {lapsPending ? (
            <p className="f1rc-note">{text.loadingLaps}</p>
          ) : driverA === null ? (
            <p className="f1rc-note">{text.driverPrompt}</p>
          ) : loadingA || (loadingB && series.length === 0) ? (
            <p className="f1rc-note">{text.preparing}</p>
          ) : failedA ? (
            <QueryError retry={retryA} copy={copy} />
          ) : series.length === 0 ? (
            <p className="f1rc-note">{text.unavailable}</p>
          ) : (
            <>
              <div className={`f1rc-compare__stage${reveal && !reduced ? " is-reveal" : ""}`}>
                <TelemetryCharts series={series} cursor={hover} comparing group={group} copy={text} onHover={setHover} />
              </div>
              <div className="f1rc-telemetry__readout">
                <TelemetryReadout title={nameOf(infoA, driverA)} sample={readingA} locale={copy.locale} gmtOffset={session.gmtOffset} noData={copy.common.noData} copy={text} />
                {other !== null ? (
                  <TelemetryReadout title={nameOf(infoB, other)} sample={readingB} locale={copy.locale} gmtOffset={session.gmtOffset} noData={copy.common.noData} copy={text} />
                ) : null}
                {hover === null ? <p className="f1rc-telemetry__hint">{text.inspect}</p> : null}
              </div>
              {failedB ? <QueryError retry={retryB} copy={copy} /> : null}
              <TelemetrySummary
                sides={
                  other !== null
                    ? [
                        { driver: infoA, number: driverA, lap: lapRecordA, stint: lapA === null ? null : stintForLap(stints.data, driverA, lapA) },
                        { driver: infoB, number: other, lap: lapRecordB, stint: lapB === null ? null : stintForLap(stints.data, other, lapB) },
                      ]
                    : [{ driver: infoA, number: driverA, lap: lapRecordA, stint: lapA === null ? null : stintForLap(stints.data, driverA, lapA) }]
                }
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
      )}
    </section>,
    host(),
  );
}

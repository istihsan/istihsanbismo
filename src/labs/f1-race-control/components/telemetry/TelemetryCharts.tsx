import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { CarSample } from "../../api/normalizeTelemetry.ts";
import type { TelemetryCopy } from "../../i18n/types-telemetry.ts";
import { brakeKind, drsKind, traceValue, type LapWindow } from "../../lib/telemetry.ts";
import { formatElapsed } from "../../lib/timingFormat.ts";
import {
  bands,
  extent,
  GUTTER_L,
  GUTTER_R,
  linePath,
  plotX,
  plotY,
  stepPath,
  type Plot,
} from "../../lib/telemetryTrace.ts";

export type TelemetrySeries = {
  samples: CarSample[];
  window: LapWindow;
  colour: string;
  dashed: boolean;
};

export type ChartGroup = "all" | "speed" | "inputs" | "powertrain" | "drs";

type TelemetryChartsProps = {
  series: TelemetrySeries[];
  /** 0–1 across the shared axis. Null hides the cursor. */
  cursor: number | null;
  comparing: boolean;
  /** The inline bench shows every trace. The comparison window shows one group. */
  group?: ChartGroup;
  copy: TelemetryCopy["telemetry"];
  onHover: (progress: number | null) => void;
  /** Single-driver playback draws the playhead outside React. Comparison leaves this off. */
  live?: boolean;
};

export type TelemetryPlayhead = {
  setProgress: (progress: number | null) => void;
};

type PlaySlot = { line: SVGLineElement | null; dot: SVGCircleElement | null };

type PlayMeta = {
  plot: Plot;
  y1: number;
  y2: number;
  min: number;
  max: number;
  read: ((time: number) => number | null) | null;
};

function placePlayhead(slots: Map<string, PlaySlot>, meta: Map<string, PlayMeta>, progress: number | null, lap: LapWindow | undefined): void {
  const time = lap && progress !== null ? lap.from + (lap.to - lap.from) * progress : null;
  for (const [key, slot] of slots) {
    const spec = meta.get(key);
    const line = slot.line;
    if (!line || !spec) continue;
    if (progress === null || time === null) {
      line.style.visibility = "hidden";
      if (slot.dot) slot.dot.style.visibility = "hidden";
      continue;
    }
    const x = plotX(progress, spec.plot);
    line.setAttribute("x1", x.toFixed(1));
    line.setAttribute("x2", x.toFixed(1));
    line.setAttribute("y1", String(spec.y1));
    line.setAttribute("y2", String(spec.y2));
    line.style.visibility = "visible";
    if (!slot.dot) continue;
    const value = spec.read?.(time) ?? null;
    if (value === null) {
      slot.dot.style.visibility = "hidden";
      continue;
    }
    slot.dot.setAttribute("cx", x.toFixed(1));
    slot.dot.setAttribute("cy", plotY(value, spec.min, spec.max, spec.plot).toFixed(1));
    slot.dot.style.visibility = "visible";
  }
}

type Drawn = { d: string; colour: string; dashed: boolean };

function usePlotWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const apply = (next: number) => {
      const rounded = Math.max(280, Math.round(next));
      setWidth((current) => (current === rounded ? current : rounded));
    };
    apply(element.clientWidth);
    const observer = new ResizeObserver(() => apply(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function numbers(series: TelemetrySeries[], read: (sample: CarSample) => number | null): number[] {
  return series.flatMap((item) =>
    item.samples.flatMap((sample) => {
      const value = read(sample);
      return value === null ? [] : [value];
    }),
  );
}

function rangeLabel(values: number[], round: (value: number) => number = Math.round): string {
  if (values.length === 0) return "";
  return `${round(Math.min(...values))}–${round(Math.max(...values))}`;
}

/** Engine speed is shown to the nearest hundred revolutions. */
function roundRpm(value: number): number {
  return Math.round(value / 100) * 100;
}

function progressFrom(event: PointerEvent<SVGSVGElement>): number {
  const rect = event.currentTarget.getBoundingClientRect();
  const view = event.currentTarget.viewBox.baseVal.width || rect.width;
  const scale = rect.width / view;
  const plot = (view - GUTTER_L - GUTTER_R) * scale;
  if (plot <= 0) return 0;
  return Math.min(1, Math.max(0, (event.clientX - rect.left - GUTTER_L * scale) / plot));
}

function Frame({
  label,
  unit,
  range,
  width,
  height,
  domain,
  cursor,
  paths,
  extra,
  playhead,
  hidden = false,
  tickLabel = Math.round,
  onHover,
}: {
  label: string;
  unit: string;
  range: string;
  width: number;
  height: number;
  domain: { min: number; max: number } | null;
  cursor: number | null;
  paths: Drawn[];
  extra?: ReactNode;
  playhead?: ReactNode;
  hidden?: boolean;
  tickLabel?: (value: number) => number;
  onHover: (event: PointerEvent<SVGSVGElement>) => void;
}) {
  const plot: Plot = { width, height, top: 8, bottom: 6 };
  const ticks = domain ? [domain.max, (domain.min + domain.max) / 2, domain.min] : [];
  return (
    <figure className="f1rc-telemetry__figure" hidden={hidden}>
      <figcaption className="f1rc-telemetry__caption">
        <span>{label}</span>
        {range ? <span className="f1rc-telemetry__range">{unit ? `${range} ${unit}` : range}</span> : null}
      </figcaption>
      <svg
        className="f1rc-telemetry__svg"
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={label}
        onPointerMove={onHover}
      >
        {domain
          ? ticks.map((tick) => {
              const y = plotY(tick, domain.min, domain.max, plot);
              return (
                <g key={tick}>
                  <line className="f1rc-telemetry__grid" x1={GUTTER_L} x2={width - GUTTER_R} y1={y} y2={y} />
                  <text x={GUTTER_L - 6} y={y + 3} textAnchor="end">
                    {tickLabel(tick)}
                  </text>
                </g>
              );
            })
          : null}
        {extra}
        {paths.map((path, index) => (
          <path
            key={`${index}-${path.dashed ? "b" : "a"}`}
            d={path.d}
            fill="none"
            stroke={path.colour}
            strokeWidth={1.6}
            strokeDasharray={path.dashed ? "7 4" : undefined}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {cursor !== null ? (
          <line
            className="f1rc-telemetry__cursor"
            x1={plotX(cursor, plot)}
            x2={plotX(cursor, plot)}
            y1={plot.top}
            y2={height - plot.bottom}
          />
        ) : null}
        {playhead}
      </svg>
    </figure>
  );
}

function PlayheadMarks({
  name,
  lineRef,
  dotRef,
}: {
  name: string;
  lineRef: (key: string) => (node: SVGLineElement | null) => void;
  dotRef?: (key: string) => (node: SVGCircleElement | null) => void;
}) {
  return (
    <>
      <line ref={lineRef(name)} className="f1rc-telemetry__playhead" />
      {dotRef ? <circle ref={dotRef(name)} className="f1rc-telemetry__playdot" r="2.75" /> : null}
    </>
  );
}

/** Four traces sharing one cursor. The path strings follow the samples, not the replay tick. */
export const TelemetryCharts = forwardRef<TelemetryPlayhead, TelemetryChartsProps>(function TelemetryCharts(
  { series, cursor, comparing, group = "all", copy, onHover, live = false },
  playheadRef,
) {
  const [ref, width] = usePlotWidth();
  const move = (event: PointerEvent<SVGSVGElement>) => onHover(progressFrom(event));
  const speedHeight = group === "speed" ? 200 : 168;
  const drawn = useMemo(() => {
    const speedPlot: Plot = { width, height: speedHeight, top: 8, bottom: 6 };
    const throttlePlot: Plot = { width, height: 96, top: 8, bottom: 6 };
    const rpmPlot: Plot = { width, height: 112, top: 8, bottom: 6 };
    const gearPlot: Plot = { width, height: 72, top: 8, bottom: 6 };
    const brakePlot: Plot = { width, height: 16 + series.length * 12, top: 4, bottom: 4 };
    const speedValues = numbers(series, (sample) => sample.speed);
    const rpmValues = numbers(series, (sample) => sample.rpm);
    const speedDomain = extent(speedValues);
    const rpmDomain = extent(rpmValues);
    return {
      speedValues,
      rpmValues,
      speedDomain,
      rpmDomain,
      brakePlot,
      speed: series.map((item) => ({
        d: linePath(item.samples, item.window, speedPlot, (sample) => sample.speed, speedDomain.min, speedDomain.max),
        colour: item.colour,
        dashed: item.dashed,
      })),
      throttle: series.map((item) => ({
        d: linePath(item.samples, item.window, throttlePlot, (sample) => sample.throttle, 0, 100),
        colour: item.colour,
        dashed: item.dashed,
      })),
      rpm: series.map((item) => ({
        d: linePath(item.samples, item.window, rpmPlot, (sample) => sample.rpm, rpmDomain.min, rpmDomain.max),
        colour: item.colour,
        dashed: item.dashed,
      })),
      gear: series.map((item) => ({
        d: stepPath(item.samples, item.window, gearPlot, (sample) => sample.gear, 0, 8),
        colour: item.colour,
        dashed: item.dashed,
      })),
      brake: series.map((item) => bands(item.samples, item.window, brakePlot, (sample) => brakeKind(sample.brake))),
      drs: series.map((item) => bands(item.samples, item.window, { width, height: 20, top: 4, bottom: 4 }, (sample) => drsKind(sample.drs))),
    };
  }, [series, width, speedHeight]);

  const slots = useRef(new Map<string, PlaySlot>());
  const meta = useRef(new Map<string, PlayMeta>());
  const progressRef = useRef<number | null>(null);
  const lapRef = useRef<LapWindow | undefined>(undefined);
  const lineBinders = useRef(new Map<string, (node: SVGLineElement | null) => void>());
  const dotBinders = useRef(new Map<string, (node: SVGCircleElement | null) => void>());
  const lineRef = (key: string) => {
    let binder = lineBinders.current.get(key);
    if (!binder) {
      binder = (node: SVGLineElement | null) => {
        const slot = slots.current.get(key) ?? { line: null, dot: null };
        slot.line = node;
        slots.current.set(key, slot);
      };
      lineBinders.current.set(key, binder);
    }
    return binder;
  };
  const dotRef = (key: string) => {
    let binder = dotBinders.current.get(key);
    if (!binder) {
      binder = (node: SVGCircleElement | null) => {
        const slot = slots.current.get(key) ?? { line: null, dot: null };
        slot.dot = node;
        slots.current.set(key, slot);
      };
      dotBinders.current.set(key, binder);
    }
    return binder;
  };
  const lap = series[0]?.window;
  lapRef.current = lap;
  const samples = series[0]?.samples;
  if (live && samples) {
    const speedPlot: Plot = { width, height: speedHeight, top: 8, bottom: 6 };
    const throttlePlot: Plot = { width, height: 96, top: 8, bottom: 6 };
    const rpmPlot: Plot = { width, height: 112, top: 8, bottom: 6 };
    const gearPlot: Plot = { width, height: 72, top: 8, bottom: 6 };
    const brakeHeight = drawn.brakePlot.height;
    const drsHeightForMark = 22 + series.length * 14;
    const mark = (key: string, plot: Plot, y1: number, y2: number, min: number, max: number, read: PlayMeta["read"]) => {
      meta.current.set(key, { plot, y1, y2, min, max, read });
    };
    mark("speed", speedPlot, 8, speedHeight - 6, drawn.speedDomain.min, drawn.speedDomain.max, (time) => traceValue(samples, time, (sample) => sample.speed, "lerp"));
    mark("throttle", throttlePlot, 8, 90, 0, 100, (time) => traceValue(samples, time, (sample) => sample.throttle, "lerp"));
    mark("brake", drawn.brakePlot, 2, brakeHeight - 2, 0, 1, null);
    mark("rpm", rpmPlot, 8, 106, drawn.rpmDomain.min, drawn.rpmDomain.max, (time) => traceValue(samples, time, (sample) => sample.rpm, "lerp"));
    mark("gear", gearPlot, 8, 66, 0, 8, (time) => traceValue(samples, time, (sample) => sample.gear, "step"));
    mark("drs", { width, height: drsHeightForMark, top: 2, bottom: 16 }, 2, drsHeightForMark - 16, 0, 1, null);
  }
  const paint = () => placePlayhead(slots.current, meta.current, progressRef.current, lapRef.current);
  useImperativeHandle(playheadRef, () => ({
    setProgress(progress: number | null) {
      progressRef.current = progress;
      placePlayhead(slots.current, meta.current, progress, lapRef.current);
    },
  }), []);
  useLayoutEffect(() => {
    if (live) paint();
  });

  const span = series[0] ? series[0].window.to - series[0].window.from : 0;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const axis: Plot = { width, height: 20, top: 0, bottom: 0 };
  const drsHeight = 22 + series.length * 14;
  const show = (section: Exclude<ChartGroup, "all">) => group === "all" || group === section;
  const progressAxis = comparing && group !== "all" && group !== "drs";
  const progress = progressAxis ? (
    <svg className="f1rc-telemetry__svg f1rc-telemetry__axis" viewBox={`0 0 ${width} 18`} width="100%" height={18} aria-hidden="true">
      {ticks.map((tick) => (
        <text key={tick} x={plotX(tick, axis)} y={14} textAnchor="middle">
          {`${Math.round(tick * 100)}%`}
        </text>
      ))}
    </svg>
  ) : null;

  return (
    <div ref={ref} className="f1rc-telemetry__charts" onPointerLeave={() => onHover(null)}>
      <Frame
        label={copy.speed}
        unit={copy.kmh}
        range={rangeLabel(drawn.speedValues)}
        width={width}
        height={speedHeight}
        domain={drawn.speedDomain}
        cursor={cursor}
        paths={drawn.speed}
        hidden={!show("speed")}
        onHover={move}
        playhead={live ? <PlayheadMarks name="speed" lineRef={lineRef} dotRef={dotRef} /> : null}
      />
      {group === "speed" ? progress : null}
      <Frame
        label={copy.throttle}
        unit="%"
        range="0–100"
        width={width}
        height={96}
        domain={{ min: 0, max: 100 }}
        cursor={cursor}
        paths={drawn.throttle}
        hidden={!show("inputs")}
        onHover={move}
        playhead={live ? <PlayheadMarks name="throttle" lineRef={lineRef} dotRef={dotRef} /> : null}
      />
      {group === "inputs" ? progress : null}
      <figure className="f1rc-telemetry__figure" hidden={!show("inputs")}>
        <figcaption className="f1rc-telemetry__caption">
          <span>{copy.brake}</span>
        </figcaption>
        <svg
          className="f1rc-telemetry__svg"
          viewBox={`0 0 ${width} ${drawn.brakePlot.height}`}
          width="100%"
          height={drawn.brakePlot.height}
          role="img"
          aria-label={copy.brake}
          onPointerMove={move}
        >
          {drawn.brake.map((lanes, index) =>
            lanes.map((band) => (
              <rect
                key={`b${index}-${band.x.toFixed(0)}-${band.key}`}
                x={band.x}
                y={4 + index * 12}
                width={band.width}
                height={8}
                className={`f1rc-telemetry__brake f1rc-telemetry__brake--${band.key}`}
              />
            )),
          )}
          {cursor !== null ? (
            <line className="f1rc-telemetry__cursor" x1={plotX(cursor, drawn.brakePlot)} x2={plotX(cursor, drawn.brakePlot)} y1={2} y2={drawn.brakePlot.height - 2} />
          ) : null}
          {live ? <PlayheadMarks name="brake" lineRef={lineRef} /> : null}
        </svg>
      </figure>
      <Frame
        label={copy.rpm}
        unit="RPM"
        range={rangeLabel(drawn.rpmValues, roundRpm)}
        tickLabel={roundRpm}
        width={width}
        height={112}
        domain={drawn.rpmDomain}
        cursor={cursor}
        paths={drawn.rpm}
        hidden={!show("powertrain")}
        onHover={move}
        playhead={live ? <PlayheadMarks name="rpm" lineRef={lineRef} dotRef={dotRef} /> : null}
      />
      <Frame
        label={copy.gear}
        unit=""
        range="0–8"
        width={width}
        height={72}
        domain={{ min: 0, max: 8 }}
        cursor={cursor}
        paths={drawn.gear}
        hidden={!show("powertrain")}
        onHover={move}
        playhead={live ? <PlayheadMarks name="gear" lineRef={lineRef} dotRef={dotRef} /> : null}
      />
      {group === "powertrain" ? progress : null}
      <figure className="f1rc-telemetry__figure" hidden={!show("drs")}>
        <figcaption className="f1rc-telemetry__caption">
          <span>{copy.drs}</span>
        </figcaption>
        <svg
          className="f1rc-telemetry__svg"
          viewBox={`0 0 ${width} ${drsHeight}`}
          width="100%"
          height={drsHeight}
          role="img"
          aria-label={copy.drs}
          onPointerMove={move}
        >
          {drawn.drs.map((lanes, index) =>
            lanes.map((band) => (
              <rect
                key={`d${index}-${band.x.toFixed(0)}-${band.key}`}
                x={band.x}
                y={4 + index * 14}
                width={band.width}
                height={10}
                className={`f1rc-telemetry__drs f1rc-telemetry__drs--${band.key}`}
              />
            )),
          )}
          {cursor !== null ? (
            <line className="f1rc-telemetry__cursor" x1={plotX(cursor, axis)} x2={plotX(cursor, axis)} y1={2} y2={drsHeight - 16} />
          ) : null}
          {live ? <PlayheadMarks name="drs" lineRef={lineRef} /> : null}
          {ticks.map((tick) => (
            <text key={tick} x={plotX(tick, axis)} y={drsHeight - 2} textAnchor="middle">
              {comparing ? `${Math.round(tick * 100)}%` : formatElapsed((span * tick) / 1000)}
            </text>
          ))}
        </svg>
      </figure>
    </div>
  );
});

import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Driver } from "../api/models.ts";
import { comparePositions } from "../api/normalizeTiming.ts";
import type { F1Copy } from "../i18n/index.ts";
import { readableOn, sampleAt } from "../lib/locationSample.ts";
import type { Projection } from "../lib/trackGeometry.ts";
import type { ReplayClock } from "../replay/clock.ts";
import type { LocationFeed } from "../replay/useLocationFeed.ts";

const RADIUS_PX = 7;
const SELECTED_SCALE = 1.35;
const FOCUS_GAP_PX = 3;
const LABEL_PX = 11;
/** Monospace advance as a share of the font size, to size the label chip without measuring. */
const MONO_ADVANCE = 0.62;

const markerId = (driver: number) => `f1rc-marker-${driver}`;

type TrackMarkersProps = {
  projection: Projection;
  unitsPerPx: number;
  feed: LocationFeed;
  clock: ReplayClock;
  /** Filled here; the tooltip reads marker positions from it. */
  markers: Map<number, SVGGElement>;
  roster: Map<number, Driver>;
  /** Running position at replay time, by car. */
  positions: Map<number, number>;
  selected: number | null;
  /** The hovered or focused car. */
  active: number | null;
  onActive: (driver: number | null) => void;
  tooltipId: string;
  /** Step at the clock's four-a-second notifications instead of every frame. */
  reducedMotion: boolean;
  copy: F1Copy;
};

/**
 * One marker per car. Positions are written straight to the DOM on every frame (four times
 * a second under reduced motion); React renders only identity, selection and focus.
 * Markers never move to avoid each other; the tooltip names the cars underneath instead.
 */
export function TrackMarkers({
  projection,
  unitsPerPx,
  feed,
  clock,
  markers,
  roster,
  positions,
  selected,
  active,
  onActive,
  tooltipId,
  reducedMotion,
  copy,
}: TrackMarkersProps) {
  const { map, tower } = copy;
  const [rover, setRover] = useState<number | null>(null);
  const shown = useRef(new Set<number>());
  const groupRef = useRef<SVGGElement>(null);
  const chunk = feed.current.data;
  const { chunksAt } = feed;

  // A car missing from the driver list still gets a marker, labelled by its number.
  const numbers = useMemo(
    () => [...new Set([...roster.keys(), ...(chunk?.tracks.keys() ?? [])])].sort((a, b) => a - b),
    [roster, chunk],
  );
  const order = useMemo(
    () =>
      [...numbers].sort(
        (a, b) => comparePositions(positions.get(a) ?? null, positions.get(b) ?? null) || a - b,
      ),
    [numbers, positions],
  );

  const draw = useCallback(
    (time: number) => {
      const chunks = chunksAt(time);
      shown.current.clear();
      for (const driver of numbers) {
        const marker = markers.get(driver);
        if (!marker) continue;
        const sample = sampleAt(chunks, driver, time);
        if (sample === null) {
          marker.dataset.state = "unavailable";
          // A hidden marker loses focus to the page; the map keeps it instead.
          if (marker === document.activeElement) groupRef.current?.focus({ preventScroll: true });
          continue;
        }
        const [x, y] = projection.project(sample.x, sample.y);
        marker.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        marker.dataset.state = sample.state;
        shown.current.add(driver);
      }
    },
    [chunksAt, numbers, markers, projection],
  );

  useEffect(() => {
    draw(clock.getTime());
    if (reducedMotion) return clock.subscribe(() => draw(clock.getTime()));
    return clock.subscribeFrame(draw);
  }, [clock, draw, reducedMotion]);

  // Every render is at most four a second; the frame loop keeps `shown` current between them.
  useEffect(() => {
    clock.setLocationUsable(shown.current.size > 0);
  });

  const reachable = (driver: number) => shown.current.has(driver);
  const tabStop =
    [rover, selected].find((driver) => driver !== null && reachable(driver)) ??
    order.find(reachable) ??
    null;
  const toggle = (driver: number) => clock.select(selected === driver ? null : driver);

  /** From the map itself (`from` null), the first step lands on the leading shown car. */
  function move(from: number | null, step: 1 | -1) {
    const list = order.filter(reachable);
    if (list.length === 0) return;
    const at = from === null ? -1 : list.indexOf(from);
    const next = list[at === -1 ? 0 : (at + step + list.length) % list.length];
    markers.get(next)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, driver: number | null) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        move(driver, 1);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        move(driver, -1);
        break;
      case "Enter":
      case " ":
        if (driver === null) return;
        toggle(driver);
        break;
      case "Escape":
        if (selected === null) return;
        clock.select(null);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    // With no car on the map, the map itself is the tab stop, so the keyboard can still reach it.
    <g
      ref={groupRef}
      role="group"
      aria-label={map.mapLabel}
      className="f1rc-markers"
      tabIndex={tabStop === null ? 0 : -1}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget) onKeyDown(event, null);
      }}
    >
      {numbers.map((driver) => {
        const listed = roster.get(driver) ?? null;
        const code = listed?.acronym ?? String(driver);
        const colour = listed?.teamColour ?? null;
        const isSelected = selected === driver;
        const radius = RADIUS_PX * unitsPerPx * (isSelected ? SELECTED_SCALE : 1);
        const gap = 3 * unitsPerPx;
        const font = LABEL_PX * unitsPerPx;
        return (
          <g
            key={driver}
            id={markerId(driver)}
            ref={(element) => {
              if (element) markers.set(driver, element);
              else markers.delete(driver);
            }}
            className="f1rc-marker"
            data-state="unavailable"
            data-tone={colour ? readableOn(colour) : "light"}
            style={colour ? ({ "--f1-marker": colour } as CSSProperties) : undefined}
            role="button"
            tabIndex={driver === tabStop ? 0 : -1}
            aria-pressed={isSelected}
            aria-label={map.markerLabel(
              listed?.fullName ?? tower.driverUnknown,
              code,
              driver,
              listed?.teamName ?? tower.teamUnknown,
            )}
            aria-describedby={active === driver ? tooltipId : undefined}
            onClick={() => toggle(driver)}
            onKeyDown={(event) => onKeyDown(event, driver)}
            onFocus={() => {
              setRover(driver);
              onActive(driver);
            }}
            onBlur={() => onActive(null)}
            onPointerEnter={() => onActive(driver)}
            onPointerLeave={() => onActive(null)}
          >
            <circle className="f1rc-marker__focus" r={radius + FOCUS_GAP_PX * unitsPerPx} />
            <circle className="f1rc-marker__dot" r={radius} />
            {isSelected || active === driver ? (
              <g className="f1rc-marker__label" transform={`translate(${radius + gap} ${-radius})`}>
                <rect
                  y={-font - gap}
                  width={code.length * font * MONO_ADVANCE + gap * 2}
                  height={font + gap * 2}
                />
                <text x={gap} y={-gap} fontSize={font}>
                  {code}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
      {/* Paints the selected car above the rest without reordering focusable nodes. */}
      {selected !== null && numbers.includes(selected) ? (
        <use href={`#${markerId(selected)}`} className="f1rc-marker-top" aria-hidden="true" />
      ) : null}
    </g>
  );
}

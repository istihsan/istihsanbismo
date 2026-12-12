import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Driver } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { OVERLAP_PX } from "../lib/locationSample.ts";
import type { ReplayClock } from "../replay/clock.ts";
import { Swatch } from "./DriverIdentity.tsx";

type TrackTooltipProps = {
  id: string;
  frame: RefObject<HTMLDivElement | null>;
  markers: Map<number, SVGGElement>;
  /** The hovered or focused car; nothing shows without one. */
  active: number | null;
  roster: Map<number, Driver>;
  positions: Map<number, number>;
  /** Replay time, UTC milliseconds. */
  time: number;
  clock: ReplayClock;
  /** Markers step four times a second instead of every frame. */
  reducedMotion: boolean;
  copy: F1Copy;
};

type Point = { x: number; y: number };

function centre(marker: SVGGElement): Point | null {
  const dot = marker.querySelector(".f1rc-marker__dot");
  if (!dot) return null;
  const box = dot.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Follows its marker every frame, and names cars drawn on the same spot four times a second. */
export function TrackTooltip({
  id,
  frame,
  markers,
  active,
  roster,
  positions,
  time,
  clock,
  reducedMotion,
  copy,
}: TrackTooltipProps) {
  const { map, tower } = copy;
  const ref = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState("");

  /** Moves the tooltip onto its marker; returns where that is, or null once it is hidden. */
  const place = useCallback((): Point | null => {
    const tip = ref.current;
    const box = frame.current;
    const marker = active === null ? undefined : markers.get(active);
    const at = marker && marker.dataset.state !== "unavailable" ? centre(marker) : null;
    if (!tip || !box || !at) {
      if (tip) tip.hidden = true;
      return null;
    }
    const origin = box.getBoundingClientRect();
    tip.hidden = false;
    tip.style.left = `${at.x - origin.left}px`;
    tip.style.top = `${at.y - origin.top}px`;
    return at;
  }, [active, frame, markers]);

  // `time` moves the markers, so each replay notification places the tooltip and checks overlaps.
  useLayoutEffect(() => {
    const at = place();
    if (!at) return;
    const others: string[] = [];
    for (const [driver, element] of markers) {
      if (driver === active || element.dataset.state === "unavailable") continue;
      const point = centre(element);
      if (point && Math.hypot(point.x - at.x, point.y - at.y) <= OVERLAP_PX) {
        others.push(roster.get(driver)?.acronym ?? String(driver));
      }
    }
    setNearby(others.join(", "));
  }, [time, place, active, markers, roster]);

  // Shares the markers' frame; when it runs before their draw, it trails them by one frame.
  useEffect(() => {
    if (reducedMotion || active === null) return;
    return clock.subscribeFrame(() => {
      place();
    });
  }, [clock, place, reducedMotion, active]);

  if (active === null) return null;
  const driver = roster.get(active) ?? null;
  const position = positions.get(active);
  return (
    <div ref={ref} id={id} role="tooltip" className="f1rc-map__tooltip" hidden>
      <p className="f1rc-map__tooltip-name">
        <Swatch colour={driver?.teamColour ?? null} />
        {driver?.acronym ? <span className="f1rc-driver__code">{driver.acronym}</span> : null}
        {driver?.fullName ?? tower.driverUnknown}
      </p>
      <p className="f1rc-muted">
        #{active} · {driver?.teamName ?? tower.teamUnknown}
      </p>
      <p>{position === undefined ? map.positionUnavailable : map.position(position)}</p>
      {nearby ? <p className="f1rc-muted">{map.overlapping(nearby)}</p> : null}
    </div>
  );
}

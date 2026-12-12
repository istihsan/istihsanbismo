import { useMemo } from "react";
import type { F1Copy } from "../i18n/index.ts";
import { cornerLabelPoint, outlinePath } from "../lib/trackGeometry.ts";
import type { TrackGeometry } from "../replay/useTrackGeometry.ts";

const CORNER_DOT_PX = 2.25;
const CORNER_TEXT_PX = 12;

type TrackOutlineProps = {
  geometry: Extract<TrackGeometry, { status: "ready" }>;
  /** viewBox units per CSS pixel, so dots and numbers keep one on-screen size. */
  unitsPerPx: number;
  copy: F1Copy;
};

/** The circuit and, from MultiViewer, its numbered corners. Decoration for screen readers. */
export function TrackOutline({ geometry, unitsPerPx, copy }: TrackOutlineProps) {
  const { outline, closed, corners, projection } = geometry;
  const path = useMemo(
    () => outlinePath(outline, projection, closed),
    [outline, projection, closed],
  );
  return (
    <g className="f1rc-map__circuit" aria-hidden="true">
      <path className="f1rc-map__track-bed" d={path} />
      <path className="f1rc-map__track" d={path} />
      {corners.map((corner, index) => {
        const [x, y] = projection.project(corner.x, corner.y);
        const [labelX, labelY] = projection.project(...cornerLabelPoint(corner, projection.size));
        return (
          <g key={index} className="f1rc-map__corner">
            <title>{copy.map.corner(corner.number)}</title>
            <circle cx={x} cy={y} r={CORNER_DOT_PX * unitsPerPx} />
            <text x={labelX} y={labelY} fontSize={CORNER_TEXT_PX * unitsPerPx}>
              {corner.number}
            </text>
          </g>
        );
      })}
    </g>
  );
}

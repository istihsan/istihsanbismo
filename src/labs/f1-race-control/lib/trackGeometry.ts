import type { CircuitCorner, TrackPoint } from "../api/modelsReplay.ts";

/**
 * Circuit geometry in the shared OpenF1 / MultiViewer frame (decimetres, y up), and the one
 * projection into SVG space that the outline, corners and car markers all go through.
 */

/** 25 m. Cars measured within 9.1 m of MultiViewer's outline when the frames agree. */
const ALIGN_TOLERANCE = 250;
/** A wrong rotation or offset leaves a whole stretch of the lap outside the tolerance. */
const ALIGN_MIN_SHARE = 0.99;
/** A traced lap closes into a loop only when its ends are within 100 m. */
const CLOSE_LOOP = 1000;
/** Padding around the drawing, as a share of its larger side. */
const PADDING = 0.04;
/** Corner numbers sit this share of the circuit's size away from the track. */
const CORNER_OFFSET = 0.035;

export type Alignment = { p95: number; share: number; aligned: boolean };

function segmentDistance(point: TrackPoint, a: TrackPoint, b: TrackPoint): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0
      ? 0
      : Math.min(Math.max(((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared, 0), 1);
  return Math.hypot(point[0] - (a[0] + along * dx), point[1] - (a[1] + along * dy));
}

/** Distance to the closed outline. Brute force: a lap trace against the outline is ~270k segments. */
function distanceToOutline(point: TrackPoint, outline: TrackPoint[]): number {
  let best = Infinity;
  for (let index = 0; index < outline.length; index += 1) {
    const next = outline[(index + 1) % outline.length];
    best = Math.min(best, segmentDistance(point, outline[index], next));
  }
  return best;
}

/** How closely a car's traced lap follows an outline: the outline is trusted only when it does. */
export function alignmentScore(outline: TrackPoint[], points: TrackPoint[]): Alignment {
  if (points.length === 0 || outline.length < 2) return { p95: Infinity, share: 0, aligned: false };
  const distances = points.map((point) => distanceToOutline(point, outline)).sort((a, b) => a - b);
  const p95 = distances[Math.min(distances.length - 1, Math.floor(distances.length * 0.95))];
  const share = distances.filter((distance) => distance <= ALIGN_TOLERANCE).length / distances.length;
  return { p95, share, aligned: share >= ALIGN_MIN_SHARE && p95 <= ALIGN_TOLERANCE };
}

export function isClosedLoop(points: TrackPoint[]): boolean {
  if (points.length < 3) return false;
  const first = points[0];
  const last = points[points.length - 1];
  return Math.hypot(first[0] - last[0], first[1] - last[1]) <= CLOSE_LOOP;
}

export type Projection = {
  viewBox: string;
  /** viewBox width over height. */
  aspect: number;
  viewBoxWidth: number;
  /** The larger side of the outline's own bounds, in data units. */
  size: number;
  project: (x: number, y: number) => TrackPoint;
};

function bounds(points: TrackPoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Rotates about the outline's centre (anticlockwise in the y-up data frame), then flips y for
 * SVG's y-down space. Rotation is MultiViewer metadata, so only its own outline passes one.
 */
export function buildProjection(outline: TrackPoint[], rotation: number | null): Projection {
  const raw = bounds(outline);
  const cx = raw.minX + raw.width / 2;
  const cy = raw.minY + raw.height / 2;
  const angle = ((rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const project = (x: number, y: number): TrackPoint => {
    const dx = x - cx;
    const dy = y - cy;
    return [dx * cos - dy * sin, -(dx * sin + dy * cos)];
  };
  const drawn = bounds(outline.map(([x, y]) => project(x, y)));
  const pad = Math.max(drawn.width, drawn.height) * PADDING;
  const width = drawn.width + pad * 2;
  const height = drawn.height + pad * 2;
  return {
    viewBox: [drawn.minX - pad, drawn.minY - pad, width, height].map(round).join(" "),
    aspect: width / height,
    viewBoxWidth: width,
    size: Math.max(raw.width, raw.height),
    project,
  };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

export function outlinePath(outline: TrackPoint[], projection: Projection, closed: boolean): string {
  const path = outline
    .map(([x, y], index) => {
      const [sx, sy] = projection.project(x, y);
      return `${index === 0 ? "M" : "L"}${round(sx)} ${round(sy)}`;
    })
    .join("");
  return closed ? `${path}Z` : path;
}

/** Where a corner's number goes: off the track along MultiViewer's label angle, in data space. */
export function cornerLabelPoint(corner: CircuitCorner, size: number): TrackPoint {
  const angle = (corner.angle * Math.PI) / 180;
  const offset = size * CORNER_OFFSET;
  return [corner.x + Math.cos(angle) * offset, corner.y + Math.sin(angle) * offset];
}

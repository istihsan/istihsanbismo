import { queryOptions, skipToken } from "@tanstack/react-query";
import { retryOnce } from "../queryClient.ts";
import { fetchJson, OpenF1Error } from "./client.ts";
import type { CircuitCorner, CircuitInfo, TrackPoint } from "./modelsReplay.ts";
import { finite, isRecord, positiveInt, text } from "./normalize.ts";
import { f1Keys } from "./queries.ts";

/**
 * MultiViewer's circuit file: unofficial and undocumented, so only the outline, corners,
 * rotation and name are read, and the map uses them only after they line up with an
 * OpenF1 trace. A different host, so it skips the OpenF1 throttle. The URL was checked
 * against MultiViewer's endpoint shape when the meeting was read.
 */
const TIMEOUT_MS = 15_000;
const MIN_OUTLINE_POINTS = 50;

function toOutline(xs: unknown, ys: unknown): TrackPoint[] | null {
  if (!Array.isArray(xs) || !Array.isArray(ys)) return null;
  if (xs.length !== ys.length || xs.length < MIN_OUTLINE_POINTS) return null;
  const points: TrackPoint[] = [];
  for (let index = 0; index < xs.length; index += 1) {
    const x = finite(xs[index]);
    const y = finite(ys[index]);
    if (x === null || y === null) return null;
    points.push([x, y]);
  }
  return points;
}

function toCorner(raw: unknown): CircuitCorner | null {
  if (!isRecord(raw) || !isRecord(raw.trackPosition)) return null;
  const number = positiveInt(raw.number);
  const angle = finite(raw.angle);
  const x = finite(raw.trackPosition.x);
  const y = finite(raw.trackPosition.y);
  if (number === null || angle === null || x === null || y === null) return null;
  return { number, x, y, angle };
}

export function toCircuitInfo(body: unknown): CircuitInfo | null {
  if (!isRecord(body)) return null;
  const outline = toOutline(body.x, body.y);
  if (outline === null) return null;
  const corners = Array.isArray(body.corners) ? body.corners.map(toCorner) : [];
  return {
    outline,
    corners: corners.filter((corner): corner is CircuitCorner => corner !== null),
    rotation: finite(body.rotation),
    name: text(body.circuitName),
  };
}

/** Errors reuse OpenF1Error's kinds; the map shows its own message, never the OpenF1 wording. */
export function circuitQuery(url: string | null) {
  return queryOptions<CircuitInfo>({
    queryKey: f1Keys.circuit(url),
    queryFn:
      url === null
        ? skipToken
        : async () => {
            const { ok, status, body } = await fetchJson(url, TIMEOUT_MS);
            if (!ok) throw new OpenF1Error("http", status);
            const info = toCircuitInfo(body);
            if (info === null) throw new OpenF1Error("invalid-response", status);
            return info;
          },
    retry: retryOnce,
  });
}

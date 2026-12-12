import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { circuitQuery } from "../api/circuit.ts";
import { referenceTraceQuery } from "../api/location.ts";
import type { CircuitCorner, TrackPoint } from "../api/modelsReplay.ts";
import type { LapIndex } from "../lib/lapIndex.ts";
import { type RetryState, useRetry } from "../lib/queryStatus.ts";
import { chooseReferenceLaps } from "../lib/referenceLap.ts";
import type { ReplayRange } from "../lib/replayRange.ts";
import {
  type Alignment,
  alignmentScore,
  buildProjection,
  isClosedLoop,
  type Projection,
} from "../lib/trackGeometry.ts";
import { useReplayClock } from "./ReplayContext.ts";

type GeometrySource = { kind: "multiviewer" } | { kind: "trace"; car: number; lap: number };

export type TrackGeometry =
  | { status: "loading" }
  /** `retry` is null when there is nothing to ask for again (no lap data to trace from). */
  | { status: "unavailable"; retry: RetryState | null }
  | {
      status: "ready";
      outline: TrackPoint[];
      closed: boolean;
      corners: CircuitCorner[];
      projection: Projection;
      source: GeometrySource;
      name: string | null;
      /** How MultiViewer's outline compared with the traced lap; null when it wasn't compared. */
      alignment: Alignment | null;
    };

type Drawing = Omit<Extract<TrackGeometry, { status: "ready" }>, "status" | "name" | "alignment">;

/**
 * The circuit to draw. MultiViewer's outline, corners and rotation are used only once an
 * OpenF1 lap trace confirms they share its frame; otherwise the trace itself is the outline.
 * Without a trace nothing is drawn: car positions are never placed on an unverified map.
 */
export function useTrackGeometry(
  sessionKey: number,
  circuitUrl: string | null,
  /** Whether the circuit has a URL isn't known yet; drawing the trace now could swap outlines later. */
  circuitPending: boolean,
  lapIndex: LapIndex | null,
  lapsPending: boolean,
  range: ReplayRange | null,
): TrackGeometry {
  const candidates = useMemo(
    () => (lapIndex && range ? chooseReferenceLaps(lapIndex, range) : []),
    [lapIndex, range],
  );
  const clock = useReplayClock();
  const circuit = useQuery(circuitQuery(circuitUrl));
  const trace = useQuery(
    referenceTraceQuery(sessionKey, candidates, () => clock?.isAttached() ?? false),
  );
  const traceRetry = useRetry(trace);

  const alignment = useMemo(
    () => (circuit.data && trace.data ? alignmentScore(circuit.data.outline, trace.data.points) : null),
    [circuit.data, trace.data],
  );
  const circuitSettled =
    !circuitPending && (circuitUrl === null || circuit.isSuccess || circuit.isError);

  const drawing = useMemo((): Drawing | null => {
    if (!trace.data || !circuitSettled) return null;
    if (circuit.data && alignment?.aligned) {
      const { outline, corners, rotation } = circuit.data;
      return {
        outline,
        closed: isClosedLoop(outline),
        corners,
        projection: buildProjection(outline, rotation),
        source: { kind: "multiviewer" },
      };
    }
    const { points, driverNumber, lapNumber } = trace.data;
    return {
      outline: points,
      closed: isClosedLoop(points),
      corners: [],
      projection: buildProjection(points, null),
      source: { kind: "trace", car: driverNumber, lap: lapNumber },
    };
  }, [trace.data, circuitSettled, circuit.data, alignment]);

  if (drawing) {
    return {
      status: "ready",
      ...drawing,
      name: drawing.source.kind === "multiviewer" ? (circuit.data?.name ?? null) : null,
      alignment,
    };
  }
  if (traceRetry.failed) {
    return {
      status: "unavailable",
      retry: {
        ...traceRetry,
        retry: (origin) => {
          if (circuit.isError) void circuit.refetch();
          traceRetry.retry(origin);
        },
      },
    };
  }
  if (!lapsPending && candidates.length === 0) return { status: "unavailable", retry: null };
  return { status: "loading" };
}

import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { retryOnce } from "../queryClient.ts";
import { openF1Get } from "./client.ts";
import { type CarSample, toCarSamples } from "./normalizeTelemetry.ts";
import { f1Keys } from "./queries.ts";
import { SupersededRequest, type Priority } from "./throttle.ts";

const TELEMETRY_GC_MS = 30 * 60_000;

type Window = { from: number; to: number };

/**
 * One lap of one driver. A lap the visitor has left is dropped while it is still
 * queued; a download that already started is kept, so coming back does not ask again.
 */
export function useCarData(
  sessionKey: number | null,
  driver: number | null,
  lap: number | null,
  window: Window | null,
  priority: Priority,
) {
  const identity = useRef({ sessionKey, driver, lap });
  identity.current = { sessionKey, driver, lap };
  const bounds = window;
  const enabled = sessionKey !== null && driver !== null && lap !== null && bounds !== null;
  const query = useQuery<CarSample[], Error>({
    queryKey: f1Keys.telemetry(sessionKey, driver, lap),
    queryFn:
      sessionKey === null || driver === null || lap === null || bounds === null
        ? skipToken
        : () =>
          openF1Get(
            "car_data",
            { session_key: sessionKey, driver_number: driver },
            {
              window: bounds,
              priority,
              stillWanted: () =>
                identity.current.sessionKey === sessionKey &&
                identity.current.driver === driver &&
                identity.current.lap === lap,
            },
          ).then(toCarSamples),
    staleTime: Infinity,
    gcTime: TELEMETRY_GC_MS,
    structuralSharing: false,
    retry: retryOnce,
  });

  const { error, refetch } = query;
  useEffect(() => {
    if (!(error instanceof SupersededRequest) || !enabled) return;
    void refetch();
  }, [error, enabled, refetch, sessionKey, driver, lap]);

  return query;
}

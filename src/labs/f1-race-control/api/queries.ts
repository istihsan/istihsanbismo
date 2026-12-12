import {
  type QueryClient,
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type OpenF1Endpoint, openF1Get } from "./client.ts";
import type { Priority } from "./throttle.ts";
import type { Session } from "./models.ts";
import { toDrivers, toMeetings, toSession, toSessions } from "./normalize.ts";
import { toPitStops, toRaceControl, toStints, toWeather } from "./normalizeEvents.ts";
import { toClassification, toIntervalSeries, toLaps, toPositionSeries } from "./normalizeTiming.ts";
import { toOvertakes } from "./normalizeOvertakes.ts";

/** Whole-session series are large; they leave the cache sooner than the rest. */
const SERIES_GC_MS = 30 * 60_000;

export const f1Keys = {
  meetings: (year: number | null) => ["f1", "meetings", year] as const,
  sessionLists: ["f1", "sessions"] as const,
  sessions: (meetingKey: number | null) => ["f1", "sessions", meetingKey] as const,
  session: (sessionKey: number | null) => ["f1", "session", sessionKey] as const,
  drivers: (sessionKey: number | null) => ["f1", "drivers", sessionKey] as const,
  positions: (sessionKey: number | null) => ["f1", "position-series", sessionKey] as const,
  intervals: (sessionKey: number | null) => ["f1", "interval-series", sessionKey] as const,
  sessionResults: (sessionKey: number | null) => ["f1", "session-results", sessionKey] as const,
  laps: (sessionKey: number | null) => ["f1", "lap-records", sessionKey] as const,
  raceControl: (sessionKey: number | null) => ["f1", "race-control", sessionKey] as const,
  weather: (sessionKey: number | null) => ["f1", "weather", sessionKey] as const,
  pitStops: (sessionKey: number | null) => ["f1", "pit-stops", sessionKey] as const,
  stints: (sessionKey: number | null) => ["f1", "stints", sessionKey] as const,
  overtakes: (sessionKey: number | null) => ["f1", "overtakes", sessionKey] as const,
  /** Every cached window of a session. */
  locations: (sessionKey: number | null) => ["f1", "location", sessionKey] as const,
  location: (sessionKey: number | null, windowStart: number) =>
    ["f1", "location", sessionKey, windowStart] as const,
  /** Last recorded car activity after a finish hint. Not a playback window. */
  locationTail: (sessionKey: number | null, from: number | null, until: number | null) =>
    ["f1", "location-tail", sessionKey, from, until] as const,
  /** `laps` names the candidate laps, so new lap data asks again. */
  referenceTrace: (sessionKey: number | null, laps: string) =>
    ["f1", "reference-trace", sessionKey, laps] as const,
  circuit: (url: string | null) => ["f1", "circuit", url] as const,
  /** One driver's car data for one lap. The window is derived from that lap. */
  telemetry: (sessionKey: number | null, driver: number | null, lap: number | null) =>
    ["f1", "telemetry", sessionKey, driver, lap] as const,
};

export function meetingsQuery(year: number | null, priority?: Priority) {
  return queryOptions({
    queryKey: f1Keys.meetings(year),
    queryFn:
      year === null
        ? skipToken
        : () => openF1Get("meetings", { year }, { priority }).then(toMeetings),
  });
}

export function useMeetings(year: number | null, priority?: Priority) {
  return useQuery(meetingsQuery(year, priority));
}

export function useSessions(meetingKey: number | null) {
  return useQuery({
    queryKey: f1Keys.sessions(meetingKey),
    queryFn:
      meetingKey === null
        ? skipToken
        : () => openF1Get("sessions", { meeting_key: meetingKey }).then(toSessions),
  });
}

/** A session already listed in the explorer opens without another request. */
function sessionFromCache(client: QueryClient, sessionKey: number) {
  for (const query of client.getQueryCache().findAll({ queryKey: f1Keys.sessionLists })) {
    const sessions = query.state.data as Session[] | undefined;
    const match = sessions?.find((session) => session.key === sessionKey);
    if (match) return { data: match, updatedAt: query.state.dataUpdatedAt };
  }
  return null;
}

export function useSession(sessionKey: number | null) {
  const client = useQueryClient();
  return useQuery({
    queryKey: f1Keys.session(sessionKey),
    queryFn:
      sessionKey === null
        ? skipToken
        : async () => {
            const raw = await openF1Get("sessions", { session_key: sessionKey });
            const session = toSession(raw, sessionKey);
            // Queues the event name before the workspace requests this session unlocks.
            if (session) void client.prefetchQuery(meetingsQuery(session.year, "now"));
            return session;
          },
    initialData: () =>
      sessionKey === null ? undefined : sessionFromCache(client, sessionKey)?.data,
    initialDataUpdatedAt: () =>
      sessionKey === null ? undefined : sessionFromCache(client, sessionKey)?.updatedAt,
  });
}

/** One endpoint for one session; a null key requests nothing. */
function useSessionData<T>(
  queryKey: readonly unknown[],
  endpoint: OpenF1Endpoint,
  sessionKey: number | null,
  parse: (raw: unknown[]) => T,
  gcTime?: number,
  priority?: Priority,
) {
  return useQuery({
    queryKey,
    queryFn:
      sessionKey === null
        ? skipToken
        : () => openF1Get(endpoint, { session_key: sessionKey }, { priority }).then(parse),
    // An explicit undefined would replace the client default rather than fall back to it.
    ...(gcTime === undefined ? {} : { gcTime }),
  });
}

export function useDrivers(sessionKey: number | null) {
  return useSessionData(f1Keys.drivers(sessionKey), "drivers", sessionKey, toDrivers);
}

export function usePositions(sessionKey: number | null) {
  return useSessionData(
    f1Keys.positions(sessionKey),
    "position",
    sessionKey,
    toPositionSeries,
    SERIES_GC_MS,
    "now",
  );
}

export function useIntervals(sessionKey: number | null) {
  return useSessionData(
    f1Keys.intervals(sessionKey),
    "intervals",
    sessionKey,
    toIntervalSeries,
    SERIES_GC_MS,
    "now",
  );
}

export function useSessionResults(sessionKey: number | null) {
  return useSessionData(
    f1Keys.sessionResults(sessionKey),
    "session_result",
    sessionKey,
    toClassification,
  );
}

export function useLaps(sessionKey: number | null) {
  return useSessionData(f1Keys.laps(sessionKey), "laps", sessionKey, toLaps, SERIES_GC_MS, "now");
}

export function useRaceControl(sessionKey: number | null) {
  return useSessionData(f1Keys.raceControl(sessionKey), "race_control", sessionKey, toRaceControl);
}

export function useWeather(sessionKey: number | null) {
  return useSessionData(f1Keys.weather(sessionKey), "weather", sessionKey, toWeather);
}

export function usePitStops(sessionKey: number | null) {
  return useSessionData(f1Keys.pitStops(sessionKey), "pit", sessionKey, toPitStops);
}

export function useStints(sessionKey: number | null) {
  return useSessionData(f1Keys.stints(sessionKey), "stints", sessionKey, toStints);
}

/** Cached for the session. Playback must not refetch this. */
export function useOvertakes(sessionKey: number | null) {
  return useSessionData(f1Keys.overtakes(sessionKey), "overtakes", sessionKey, toOvertakes);
}

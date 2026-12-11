import { type QueryClient, skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { openF1Get } from "./client.ts";
import type { Session } from "./models.ts";
import { toDrivers, toMeetings, toSession, toSessions } from "./normalize.ts";

export const f1Keys = {
  meetings: (year: number | null) => ["f1", "meetings", year] as const,
  sessionLists: ["f1", "sessions"] as const,
  sessions: (meetingKey: number | null) => ["f1", "sessions", meetingKey] as const,
  session: (sessionKey: number | null) => ["f1", "session", sessionKey] as const,
  drivers: (sessionKey: number | null) => ["f1", "drivers", sessionKey] as const,
};

export function useMeetings(year: number | null) {
  return useQuery({
    queryKey: f1Keys.meetings(year),
    queryFn: year === null ? skipToken : () => openF1Get("meetings", { year }).then(toMeetings),
  });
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
        : () =>
            openF1Get("sessions", { session_key: sessionKey }).then((raw) =>
              toSession(raw, sessionKey),
            ),
    initialData: () =>
      sessionKey === null ? undefined : sessionFromCache(client, sessionKey)?.data,
    initialDataUpdatedAt: () =>
      sessionKey === null ? undefined : sessionFromCache(client, sessionKey)?.updatedAt,
  });
}

export function useDrivers(sessionKey: number | null) {
  return useQuery({
    queryKey: f1Keys.drivers(sessionKey),
    queryFn:
      sessionKey === null
        ? skipToken
        : () => openF1Get("drivers", { session_key: sessionKey }).then(toDrivers),
  });
}

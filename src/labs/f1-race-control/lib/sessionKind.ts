import type { Session } from "../api/models.ts";

export type SessionKind =
  | "race"
  | "sprint"
  | "qualifying"
  | "sprint-qualifying"
  | "practice"
  | "other";

/** OpenF1 types Sprints as "Race" and Sprint Qualifying as "Qualifying"; the name tells them apart. */
export function sessionKind(session: Pick<Session, "type" | "name">): SessionKind {
  const sprint = /sprint/i.test(session.name);
  if (session.type === "Race") return sprint ? "sprint" : "race";
  if (session.type === "Qualifying") return sprint ? "sprint-qualifying" : "qualifying";
  if (session.type === "Practice") return "practice";
  return "other";
}

/** OpenF1 documents intervals for races only. An unknown type still asks, and the data decides. */
export function recordsIntervals(kind: SessionKind): boolean {
  return kind === "race" || kind === "sprint" || kind === "other";
}

export function isRaceLike(kind: SessionKind): boolean {
  return kind === "race" || kind === "sprint";
}

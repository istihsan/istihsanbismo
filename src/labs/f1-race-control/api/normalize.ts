import { OpenF1Error } from "./client.ts";
import type { Driver, Meeting, Session } from "./models.ts";

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInt(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function instant(value: unknown): string | null {
  const iso = text(value);
  return iso !== null && !Number.isNaN(Date.parse(iso)) ? iso : null;
}

function yearOf(raw: Raw, start: string | null): number | null {
  return positiveInt(raw.year) ?? (start ? new Date(start).getUTCFullYear() : null);
}

function byStart(a: { start: string | null }, b: { start: string | null }): number {
  if (a.start === null || b.start === null) return a.start === b.start ? 0 : a.start ? -1 : 1;
  return Date.parse(a.start) - Date.parse(b.start);
}

export function normalizeTeamColour(value: unknown): string | null {
  const match = typeof value === "string" ? /^#?([0-9a-f]{6})$/i.exec(value.trim()) : null;
  return match ? `#${match[1].toUpperCase()}` : null;
}

function toMeeting(raw: unknown): Meeting | null {
  if (!isRecord(raw)) return null;
  const key = positiveInt(raw.meeting_key);
  const name = text(raw.meeting_name);
  const start = instant(raw.date_start);
  const year = yearOf(raw, start);
  if (key === null || name === null || start === null || year === null) return null;
  return {
    key,
    name,
    location: text(raw.location),
    countryName: text(raw.country_name),
    countryCode: text(raw.country_code),
    circuitName: text(raw.circuit_short_name),
    start,
    end: instant(raw.date_end),
    gmtOffset: text(raw.gmt_offset),
    year,
    cancelled: raw.is_cancelled === true,
  };
}

function toSessionRecord(raw: unknown): Session | null {
  if (!isRecord(raw)) return null;
  const key = positiveInt(raw.session_key);
  const meetingKey = positiveInt(raw.meeting_key);
  const name = text(raw.session_name);
  const start = instant(raw.date_start);
  const year = yearOf(raw, start);
  if (key === null || meetingKey === null || name === null || year === null) return null;
  return {
    key,
    meetingKey,
    name,
    type: text(raw.session_type),
    start,
    end: instant(raw.date_end),
    gmtOffset: text(raw.gmt_offset),
    year,
    circuitName: text(raw.circuit_short_name),
    location: text(raw.location),
    countryName: text(raw.country_name),
    cancelled: raw.is_cancelled === true,
  };
}

function toDriver(raw: unknown): Driver | null {
  if (!isRecord(raw)) return null;
  const number = positiveInt(raw.driver_number);
  const acronym = text(raw.name_acronym);
  const fullName = text(raw.full_name) ?? text(raw.broadcast_name) ?? acronym;
  if (number === null || fullName === null) return null;
  return {
    number,
    acronym,
    fullName,
    teamName: text(raw.team_name),
    teamColour: normalizeTeamColour(raw.team_colour),
  };
}

/** Records that all fail to parse mean the response shape changed, not that the list is empty. */
function compact<T>(raw: unknown[], parse: (record: unknown) => T | null): T[] {
  const records = raw.map(parse).filter((record): record is T => record !== null);
  if (raw.length > 0 && records.length === 0) throw new OpenF1Error("invalid-response");
  return records;
}

export function toMeetings(raw: unknown[]): Meeting[] {
  return compact(raw, toMeeting).sort(byStart);
}

export function toSessions(raw: unknown[]): Session[] {
  return compact(raw, toSessionRecord).sort(byStart);
}

export function toSession(raw: unknown[], sessionKey: number): Session | null {
  return toSessions(raw).find((session) => session.key === sessionKey) ?? null;
}

export function toDrivers(raw: unknown[]): Driver[] {
  const byNumber = new Map<number, Driver>();
  for (const driver of compact(raw, toDriver)) {
    if (!byNumber.has(driver.number)) byNumber.set(driver.number, driver);
  }
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
}

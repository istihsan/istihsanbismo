import { OpenF1Error } from "./client.ts";
import type { Driver, Meeting, Session } from "./models.ts";

type Raw = Record<string, unknown>;

export function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function positiveInt(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Zero is a real count here (laps of a car that never started). */
export function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A recorded duration; zero or less means nothing was recorded. */
export function seconds(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number > 0 ? number : null;
}

export function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** OpenF1 sends microseconds; milliseconds are the precision every engine parses. */
export function instant(value: unknown): string | null {
  const raw = text(value);
  const iso = raw === null ? null : raw.replace(/(\.\d{3})\d+/, "$1");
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

const CIRCUIT_INFO_URL = /^https:\/\/api\.multiviewer\.app\/api\/v1\/circuits\/\d+\/\d{4}$/;

/** Only MultiViewer's circuit endpoint; any other host or path is dropped. */
function circuitInfoUrl(value: unknown): string | null {
  const url = text(value);
  return url !== null && CIRCUIT_INFO_URL.test(url) ? url : null;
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
    circuitInfoUrl: circuitInfoUrl(raw.circuit_info_url),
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
export function compact<T>(raw: unknown[], parse: (record: unknown) => T | null): T[] {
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

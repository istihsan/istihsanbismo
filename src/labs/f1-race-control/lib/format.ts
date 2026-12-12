/**
 * Circuit-local dates and times. OpenF1 sends UTC instants plus the circuit's
 * gmt_offset; shifting by the offset and formatting in UTC gives local wall time.
 */
const MINUTE = 60_000;

export function offsetMinutes(gmtOffset: string | null): number | null {
  const match = gmtOffset ? /^([+-])?(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(gmtOffset) : null;
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** "Local time (UTC+04:00)", or plain "UTC" when the offset is unknown and times stay in UTC. */
export function zoneCaption(localTimeLabel: string, gmtOffset: string | null): string {
  const minutes = offsetMinutes(gmtOffset);
  if (minutes === null) return "UTC";
  const sign = minutes < 0 ? "\u2212" : "+";
  const abs = Math.abs(minutes);
  return `${localTimeLabel} (UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)})`;
}

/** `when` is an ISO instant or UTC milliseconds. */
function circuitDate(when: string | number | null, gmtOffset: string | null): Date | null {
  const time = typeof when === "number" ? when : when ? Date.parse(when) : Number.NaN;
  if (Number.isNaN(time)) return null;
  return new Date(time + (offsetMinutes(gmtOffset) ?? 0) * MINUTE);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function format(locale: string, options: Intl.DateTimeFormatOptions, date: Date): string {
  const id = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatters.get(id);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    formatters.set(id, formatter);
  }
  return formatter.format(date);
}

const FULL_DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

/** Meeting span: "5–7 Dec 2025", "28 Feb – 2 Mar 2026". Both F1 locales put the day first. */
export function formatDateRange(
  locale: string,
  start: string | null,
  end: string | null,
  gmtOffset: string | null,
): string | null {
  const from = circuitDate(start, gmtOffset);
  if (!from) return null;
  const to = circuitDate(end, gmtOffset);
  const last = to ? format(locale, FULL_DATE, to) : "";
  if (!to || from.toISOString().slice(0, 10) === to.toISOString().slice(0, 10)) {
    return format(locale, FULL_DATE, from);
  }
  if (from.getUTCFullYear() !== to.getUTCFullYear()) {
    return `${format(locale, FULL_DATE, from)} \u2013 ${last}`;
  }
  if (from.getUTCMonth() !== to.getUTCMonth()) {
    return `${format(locale, { day: "numeric", month: "short" }, from)} \u2013 ${last}`;
  }
  return `${format(locale, { day: "numeric" }, from)}\u2013${last}`;
}

export function formatSessionDay(
  locale: string,
  start: string | null,
  gmtOffset: string | null,
): string | null {
  const date = circuitDate(start, gmtOffset);
  return date ? format(locale, { weekday: "short", day: "numeric", month: "short" }, date) : null;
}

export function formatLongDate(
  locale: string,
  start: string | null,
  gmtOffset: string | null,
): string | null {
  const date = circuitDate(start, gmtOffset);
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  return date ? format(locale, options, date) : null;
}

/** "13:30–14:30" (en-GB) or "13.30–14.30" (id-ID). */
export function formatTimeRange(
  locale: string,
  start: string | null,
  end: string | null,
  gmtOffset: string | null,
): string | null {
  const from = circuitDate(start, gmtOffset);
  if (!from) return null;
  const options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  const to = circuitDate(end, gmtOffset);
  const first = format(locale, options, from);
  return to ? `${first}\u2013${format(locale, options, to)}` : first;
}

/** "14:58:11" (en-GB) or "14.58.11" (id-ID), from an ISO instant or UTC milliseconds. */
export function formatClock(
  locale: string,
  when: string | number | null,
  gmtOffset: string | null,
): string | null {
  const date = circuitDate(when, gmtOffset);
  const options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  };
  return date ? format(locale, options, date) : null;
}

const numberFormatters = new Map<string, Intl.NumberFormat>();

/** Measurements in the reader's locale, fixed to `digits` decimals: 20.5 or 20,5. */
export function formatDecimal(locale: string, value: number, digits: number): string {
  const id = `${locale}|${digits}`;
  let formatter = numberFormatters.get(id);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    numberFormatters.set(id, formatter);
  }
  return formatter.format(value);
}

/** "Yas Island, United Arab Emirates"; a location equal to its country is named once. */
export function placeName(location: string | null, country: string | null): string | null {
  if (location && country && location !== country) return `${location}, ${country}`;
  return location ?? country;
}

export function isUpcoming(start: string | null): boolean {
  return start !== null && Date.parse(start) > Date.now();
}

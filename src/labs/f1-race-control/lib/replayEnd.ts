import type { RaceControlMessage } from "../api/models.ts";

/**
 * A lap estimate may sit this far past the last location sample.
 * OpenF1 documents `date_start` as approximate, so this is not a finish-line crossing.
 */
const LAP_NEAR_LOCATION_MS = 90_000;
/** How long cars may still be recorded after a finish the schedule does not already cover. */
const COOLDOWN_MS = 15 * 60_000;
/** The flag landed on the scheduled end, so only a short cool-down is worth reading. */
const NEAR_SCHEDULE_MS = 2 * 60_000;
const NEAR_SCHEDULE_TAIL_MS = 8 * 60_000;
/** Classification alone never trims a session that finishes this close to its slot. */
const MIN_CUT_MS = 3 * 60_000;

const STARTED = "SESSION STARTED";
const FINISHED = "SESSION FINISHED";

function utc(iso: string): number | null {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : time;
}

/**
 * The last chequered flag or "SESSION FINISHED" that no later "SESSION STARTED" reopens.
 * Qualifying sends one pair per segment. A red-flag "SESSION ABORTED" is not a finish.
 * Those three SessionStatus texts are the ones OpenF1 has actually returned.
 */
export function explicitFinish(messages: RaceControlMessage[]): number | null {
  let lastStart = -Infinity;
  let lastFinish: number | null = null;
  for (const message of messages) {
    const time = utc(message.date);
    if (time === null) continue;
    const text = message.message?.trim().toUpperCase() ?? "";
    if (message.category === "SessionStatus" && text === STARTED && time > lastStart) lastStart = time;
    const chequered = message.flag?.trim().toUpperCase() === "CHEQUERED";
    const finished = message.category === "SessionStatus" && text === FINISHED;
    if ((chequered || finished) && (lastFinish === null || time > lastFinish)) lastFinish = time;
  }
  if (lastFinish === null || lastStart > lastFinish) return null;
  return lastFinish;
}

/** The short location span worth reading. Null when nothing can justify a search. */
export function locationSearch(input: {
  messages: RaceControlMessage[];
  lapLastEnd: number | null;
  hasResults: boolean;
  scheduledEnd: string | null;
}): { from: number; until: number } | null {
  const scheduled = input.scheduledEnd === null ? null : utc(input.scheduledEnd);
  const finish = explicitFinish(input.messages);
  if (finish !== null) {
    const until =
      scheduled !== null && Math.abs(scheduled - finish) <= NEAR_SCHEDULE_MS
        ? finish + NEAR_SCHEDULE_TAIL_MS
        : Math.max(scheduled ?? finish, finish + COOLDOWN_MS);
    return until > finish ? { from: finish, until } : null;
  }
  // No flag. A classified session whose last lap ended well before the slot can still be bounded,
  // and only by looking just after that lap — never by scanning the whole remaining slot.
  if (!input.hasResults || input.lapLastEnd === null || scheduled === null) return null;
  if (scheduled - input.lapLastEnd < MIN_CUT_MS) return null;
  const until = Math.min(scheduled, input.lapLastEnd + COOLDOWN_MS);
  return until > input.lapLastEnd ? { from: input.lapLastEnd, until } : null;
}

/**
 * UTC milliseconds where recorded session activity ends, or null to keep the scheduled slot.
 * One driver's last sample is never the input: `locationLast` and `lapLastEnd` are session-wide.
 */
export function effectiveReplayEnd(input: {
  finish: number | null;
  lapLastEnd: number | null;
  /** Latest location sample at or after the hint. Null when that window was empty or unread. */
  locationLast: number | null;
  /** A quiet stretch followed the last sample, or the hint window itself was empty. */
  locationSettled: boolean;
  hasResults: boolean;
  scheduledEnd: string | null;
}): number | null {
  const scheduled = input.scheduledEnd === null ? null : utc(input.scheduledEnd);
  const { finish, lapLastEnd, locationLast, locationSettled, hasResults } = input;

  if (finish !== null) {
    if (locationSettled && locationLast !== null) {
      let end = Math.max(finish, locationLast);
      if (
        lapLastEnd !== null &&
        lapLastEnd > end &&
        lapLastEnd - locationLast <= LAP_NEAR_LOCATION_MS
      ) {
        end = lapLastEnd;
      }
      return end;
    }
    // Cars were still being recorded through the whole search. Do not cut them off.
    if (!locationSettled && locationLast !== null) return null;
    let end = finish;
    if (lapLastEnd !== null && lapLastEnd > end) end = lapLastEnd;
    return end;
  }

  if (!hasResults || !locationSettled || locationLast === null || lapLastEnd === null) return null;
  // Location that dies while laps are still being completed is a hole, not a finish.
  if (locationLast + LAP_NEAR_LOCATION_MS < lapLastEnd) return null;
  const end = Math.max(locationLast, lapLastEnd);
  if (scheduled !== null && scheduled - end < 60_000) return null;
  return end;
}

import type { RaceControlMessage } from "../api/models.ts";

export type Tone =
  | "green"
  | "amber"
  | "amber-solid"
  | "red"
  | "red-solid"
  | "blue"
  | "strong"
  | "muted";

export type TagKey =
  | "green"
  | "clear"
  | "yellow"
  | "doubleYellow"
  | "red"
  | "chequered"
  | "blue"
  | "blackWhite"
  | "black"
  | "blackOrange"
  | "safetyCar"
  | "vsc"
  | "session"
  | "drs"
  | "carEvent"
  | "stewards"
  | "incident"
  | "other";

/** A known value gets a localized label; anything else shows OpenF1's own words. */
export type FeedTag = { tone: Tone } & ({ key: TagKey } | { raw: string });

/** The copy's label for an OpenF1 value, else the value itself. Own keys only, never the prototype. */
export function labelFor(labels: Record<string, string>, value: string): string {
  return Object.prototype.hasOwnProperty.call(labels, value) ? labels[value] : value;
}

const FLAGS = new Map<string, [TagKey, Tone]>([
  ["GREEN", ["green", "green"]],
  ["CLEAR", ["clear", "green"]],
  ["YELLOW", ["yellow", "amber"]],
  ["DOUBLE YELLOW", ["doubleYellow", "amber-solid"]],
  ["RED", ["red", "red-solid"]],
  ["CHEQUERED", ["chequered", "strong"]],
  ["BLUE", ["blue", "blue"]],
  ["BLACK AND WHITE", ["blackWhite", "strong"]],
  ["BLACK", ["black", "red"]],
  ["BLACK AND ORANGE", ["blackOrange", "red"]],
]);

/** The FIA's standard openings label the message itself; they never imply a track state. */
function otherTag(message: string | null): FeedTag {
  if (message !== null && /^FIA STEWARDS:/.test(message)) return { key: "stewards", tone: "strong" };
  if (message !== null && /\bINCIDENT\b/.test(message)) return { key: "incident", tone: "strong" };
  return { key: "other", tone: "muted" };
}

/** Tag and tone come from OpenF1's category and flag fields, never from keywords in the message. */
export function feedTag({ category, flag, message }: RaceControlMessage): FeedTag | null {
  if (flag !== null) {
    const known = FLAGS.get(flag.toUpperCase());
    return known ? { key: known[0], tone: known[1] } : { raw: flag, tone: "muted" };
  }
  switch (category) {
    case null:
      return null;
    // Only this category names a Safety Car; the message only tells a VSC from a full one.
    case "SafetyCar":
      return /^(VIRTUAL SAFETY CAR|VSC)\b/.test(message ?? "")
        ? { key: "vsc", tone: "amber" }
        : { key: "safetyCar", tone: "amber-solid" };
    case "SessionStatus":
      return { key: "session", tone: "strong" };
    case "CarEvent":
      return { key: "carEvent", tone: "strong" };
    case "Drs":
      return { key: "drs", tone: "muted" };
    case "Other":
      return otherTag(message);
    default:
      return { raw: category, tone: "muted" };
  }
}

const CATEGORY_ORDER = ["Flag", "SafetyCar", "SessionStatus", "CarEvent", "Drs", "Other"];

function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
}

export type CategoryCount = { category: string; count: number };

/** The categories this session actually has, known ones first, then the rest alphabetically. */
export function categoriesIn(messages: RaceControlMessage[]): CategoryCount[] {
  const counts = new Map<string, number>();
  for (const { category } of messages) {
    if (category !== null) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return [...counts]
    .map(([category, total]) => ({ category, count: total }))
    .sort(
      (a, b) =>
        categoryRank(a.category) - categoryRank(b.category) ||
        a.category.localeCompare(b.category),
    );
}

/** Only OpenF1's driver_number field; car numbers are never read out of message text. */
export function carNumbersIn(messages: RaceControlMessage[]): number[] {
  const numbers = new Set<number>();
  for (const { driverNumber } of messages) if (driverNumber !== null) numbers.add(driverNumber);
  return [...numbers].sort((a, b) => a - b);
}

export type FeedFilter = { category: string | null; car: number | null };

export function filterFeed(messages: RaceControlMessage[], filter: FeedFilter) {
  return messages.filter(
    (message) =>
      (filter.category === null || message.category === filter.category) &&
      (filter.car === null || message.driverNumber === filter.car),
  );
}

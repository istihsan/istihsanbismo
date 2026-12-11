/** UI models. Normalized from OpenF1; no media URLs are carried over. */

export type Meeting = {
  key: number;
  name: string;
  location: string | null;
  countryName: string | null;
  countryCode: string | null;
  circuitName: string | null;
  /** ISO instant (UTC). */
  start: string;
  end: string | null;
  /** Circuit offset from UTC, as OpenF1 sends it ("04:00:00", "-04:00:00"). */
  gmtOffset: string | null;
  year: number;
  cancelled: boolean;
};

export type Session = {
  key: number;
  meetingKey: number;
  name: string;
  type: string | null;
  start: string | null;
  end: string | null;
  gmtOffset: string | null;
  year: number;
  circuitName: string | null;
  location: string | null;
  countryName: string | null;
  cancelled: boolean;
};

export type Driver = {
  number: number;
  acronym: string | null;
  fullName: string;
  teamName: string | null;
  /** Validated `#RRGGBB`, or null. */
  teamColour: string | null;
};

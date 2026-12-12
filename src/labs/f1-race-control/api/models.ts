/** UI models. Normalized from OpenF1; image and flag URLs are not carried over. */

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
  /** MultiViewer circuit data, only when the URL matches its known shape. */
  circuitInfoUrl: string | null;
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

/** Seconds, a verbatim lap note such as "+1 LAP", or null when not recorded. */
export type TimingGap = number | string | null;

export type PositionRecord = { driverNumber: number; position: number; date: string };

export type IntervalRecord = {
  driverNumber: number;
  interval: TimingGap;
  gapToLeader: TimingGap;
  date: string;
};

/** One record per driver, the newest each sent, and the newest timestamp among them. */
export type Latest<T> = { records: T[]; through: string | null };

/** Recorded lap times in seconds. Best leaves out pit-out laps; last is the final timed lap. */
export type LapSummary = { driverNumber: number; best: number | null; last: number | null };

export type ClassificationEntry = {
  driverNumber: number;
  position: number | null;
  laps: number | null;
  /** One value per qualifying phase when OpenF1 sends arrays, otherwise one value. */
  durations: (number | null)[];
  gaps: TimingGap[];
  dnf: boolean;
  dns: boolean;
  dsq: boolean;
};

export type RaceControlMessage = {
  date: string;
  category: string | null;
  flag: string | null;
  scope: string | null;
  sector: number | null;
  driverNumber: number | null;
  lapNumber: number | null;
  qualifyingPhase: number | null;
  message: string | null;
};

export type WeatherObservation = {
  date: string;
  /** °C */
  airTemperature: number | null;
  trackTemperature: number | null;
  /** % */
  humidity: number | null;
  /** OpenF1 sends a 0/1 flag, not an amount. */
  rainfall: boolean | null;
  /** m/s */
  windSpeed: number | null;
  /** Degrees, 0–359. */
  windDirection: number | null;
};

export type Stint = {
  driverNumber: number;
  stintNumber: number;
  lapStart: number;
  lapEnd: number;
  /** OpenF1 compound name, uppercased. Null when the field is missing. */
  compound: string | null;
  /** Laps already on the tyre when the stint began. Null when OpenF1 omits it. */
  tyreAgeAtStart: number | null;
};

export type PitStop = {
  date: string;
  driverNumber: number;
  lapNumber: number | null;
  /** Seconds in the pit lane, entry to exit. */
  laneDuration: number | null;
  /** Seconds stationary; OpenF1 records it from the 2024 United States GP onwards. */
  stopDuration: number | null;
};

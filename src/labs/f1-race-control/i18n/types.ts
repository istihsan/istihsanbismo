import type { OpenF1ErrorKind } from "../api/client.ts";
import type { TagKey } from "../lib/raceControl.ts";
import type { ResultStatus } from "../lib/timing.ts";
import type { ReplayCopy } from "./types-replay.ts";
import type { TelemetryCopy } from "./types-telemetry.ts";

export type F1Copy = {
  /** BCP 47 tag for Intl date and time formatting. */
  locale: string;
  product: string;
  historicalData: string;
  backToPortfolio: string;
  description: string;
  footer: { prefix: string; source: string; disclaimer: string };
  explorer: {
    title: string;
    seasonHeading: string;
    eventHeading: string;
    sessionHeading: string;
    scheduleCaption: string;
    sessionPrompt: string;
    open: string;
    openHint: string;
    emptySeason: (year: number) => string;
    viewSeason: (year: number) => string;
    emptySessions: string;
    events: (count: number) => string;
    sessions: (count: number) => string;
  };
  labels: {
    season: string;
    circuit: string;
    location: string;
    date: string;
    localTime: string;
    cancelled: string;
    upcoming: string;
  };
  workspace: {
    backToExplorer: string;
    eventUnavailable: string;
    dataHeading: string;
    cancelled: string;
    upcoming: string;
  };
  states: {
    loading: string;
    loadingSession: string;
    retry: string;
    retrying: string;
    error: string;
    errors: Record<Exclude<OpenF1ErrorKind, "http">, string> & {
      http: (status: number | null) => string;
    };
  };
  sessionNotFound: { title: string; body: string };
  sessionUnavailable: { title: string };
  notFound: { title: string; body: string; action: string };
} & WorkspaceCopy &
  ReplayCopy &
  TelemetryCopy;

export type WorkspaceCopy = {
  common: {
    /** Screen-reader text for the "—" marker. */
    noData: string;
    times: (zone: string) => string;
    /** Q1–Q3, or SQ1–SQ3 in Sprint Qualifying. */
    phase: (phase: number, sprint: boolean) => string;
  };
  tower: {
    heading: string;
    views: string;
    /** Without a replay the order is the latest recorded; with one it follows replay time. */
    latest: string;
    replayOrder: string;
    official: string;
    historical: string;
    atReplayTime: string;
    updatedThrough: (time: string) => string;
    officialSource: string;
    /** The official view's caption while a replay runs. */
    officialStatic: string;
    officialMissing: string;
    latestNote: string;
    replayNote: string;
    officialNote: string;
    noPositions: string;
    empty: string;
    /** Added to latestNote only when interval columns are shown. */
    intervalsNote: string;
    intervalsRaceOnly: string;
    intervalsLoading: string;
    intervalsMissing: string;
    intervalsFailed: string;
    lapsLoading: string;
    lapsMissing: string;
    lapsFailed: string;
    leader: string;
    driverUnknown: string;
    teamUnknown: string;
    /** Hint on the driver toggle while a replay runs. */
    selectDriver: (name: string) => string;
    count: (count: number) => string;
    columns: {
      position: string;
      number: string;
      driver: string;
      team: string;
      interval: string;
      gap: string;
      last: string;
      best: string;
      laps: string;
      time: string;
    };
    status: Record<ResultStatus, string>;
  };
  feed: {
    heading: string;
    count: (shown: number, total: number) => string;
    category: string;
    allCategories: string;
    driver: string;
    allDrivers: string;
    driverHint: string;
    selectAll: string;
    clear: string;
    searchEvents: string;
    searchDrivers: string;
    noResults: string;
    /** OpenF1 category values; unknown ones show verbatim. */
    categories: Record<string, string>;
    tags: Record<TagKey, string>;
    /** OpenF1 scope values; unknown ones show verbatim. */
    scopes: Record<string, string>;
    lap: (lap: number) => string;
    car: (car: number) => string;
    sector: (sector: number) => string;
    listLabel: string;
    empty: string;
    /** Messages exist, but none by the replay time. */
    noneYet: string;
    noMatch: string;
    showAll: string;
    latestTag: string;
    jumpTo: (time: string) => string;
  };
  weather: {
    heading: string;
    recordedAt: (time: string) => string;
    noneYet: (time: string) => string;
    air: string;
    track: string;
    humidity: string;
    rainfall: string;
    windSpeed: string;
    windDirection: string;
    rain: string;
    dry: string;
    count: (count: number) => string;
    empty: string;
  };
  pits: {
    heading: string;
    columns: { lap: string; stop: string; lane: string };
    hover: string;
    compounds: { SOFT: string; MEDIUM: string; HARD: string; INTERMEDIATE: string; WET: string; DNF: string };
    stintsFailed: string;
    legend: string;
    noStopTimes: string;
    /** Stops made by the replay time, of all recorded. */
    count: (shown: number, total: number) => string;
    empty: string;
    noneYet: string;
    orderNote: string;
    notSynced: string;
    jumpTo: string;
  };
  boot: {
    title: string;
    ready: string;
    continue: string;
    session: string;
    drivers: string;
    circuit: string;
    align: string;
    positions: string;
    timing: string;
    unavailable: string;
    failed: string;
    memories: string;
  };
  exchange: {
    pass: (overtaker: string, overtaken: string) => string;
    neutral: (overtaker: string, overtaken: string) => string;
    several: (count: number) => string;
    place: (position: number) => string;
    places: (delta: number) => string;
    ahead: string;
    behind: string;
    kickerPass: string;
    kickerChange: string;
  };
};

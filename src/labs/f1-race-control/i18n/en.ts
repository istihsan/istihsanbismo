import { enReplay } from "./en-replay.ts";
import { enTelemetry } from "./en-telemetry.ts";
import { enWorkspace } from "./en-workspace.ts";
import { plural } from "./plural.ts";
import type { F1Copy } from "./types.ts";

export const en: F1Copy = {
  locale: "en-GB",
  product: "F1 Race Control",
  historicalData: "Historical Data",
  backToPortfolio: "Back to Portfolio",
  description:
    "Explore historical Formula 1 sessions through event schedules, driver information, and motorsport data.",
  footer: {
    prefix: "Historical data provided by",
    source: "OpenF1",
    disclaimer:
      "Independent fan project. Not affiliated with Formula 1, FIA, or Formula One Management.",
  },
  explorer: {
    title: "Session Explorer",
    seasonHeading: "Select Season",
    eventHeading: "Select Grand Prix",
    sessionHeading: "Select Session",
    scheduleCaption: "Session Schedule",
    sessionPrompt: "Choose a Grand Prix to see its session schedule.",
    open: "Open Session",
    openHint: "Choose a session to open its workspace.",
    emptySeason: (year) => `No events are published for ${year} yet.`,
    viewSeason: (year) => `View ${year} season`,
    emptySessions: "OpenF1 has no sessions listed for this event.",
    events: (count) => plural(count, "event", "events"),
    sessions: (count) => plural(count, "session", "sessions"),
  },
  labels: {
    season: "Season",
    circuit: "Circuit",
    location: "Location",
    date: "Date",
    localTime: "Local time",
    cancelled: "Cancelled",
    upcoming: "Upcoming",
  },
  workspace: {
    backToExplorer: "Session Explorer",
    eventUnavailable: "Event name unavailable.",
    dataHeading: "Session Data",
    cancelled:
      "This session was cancelled, so OpenF1 has no timing, race-control, weather or pit-stop records for it.",
    upcoming:
      "This session hasn't run yet. Timing, race control, weather and pit-stop data appear here once OpenF1 publishes them.",
  },
  states: {
    loading: "Loading…",
    loadingSession: "Loading session…",
    retry: "Retry",
    retrying: "Retrying…",
    error: "Unavailable",
    errors: {
      network: "Couldn't reach OpenF1. Check your connection and try again.",
      "rate-limited": "OpenF1 is limiting requests right now. Wait a moment, then retry.",
      restricted:
        "OpenF1 declined this request. Free access can be limited while a session is live; try again later.",
      "invalid-response": "OpenF1 sent data this page can't read. Try again later.",
      http: (status) =>
        `OpenF1 returned an error${status === null ? "" : ` (HTTP ${status})`}. Try again later.`,
    },
  },
  sessionNotFound: {
    title: "Session not found",
    body: "OpenF1 has no session at this address. Check the link, or pick a session from the explorer.",
  },
  sessionUnavailable: { title: "Session unavailable" },
  notFound: {
    title: "Page not found",
    body: "This address isn't part of F1 Race Control.",
    action: "Open Session Explorer",
  },
  ...enWorkspace,
  ...enReplay,
  ...enTelemetry,
};

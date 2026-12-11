import type { F1Copy } from "./types.ts";

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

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
  roster: {
    heading: "Driver Line-up",
    number: "No.",
    driver: "Driver",
    team: "Team",
    empty: "OpenF1 has no driver line-up for this session.",
    teamUnknown: "Team not listed",
    count: (count) => plural(count, "driver", "drivers"),
  },
  workspace: {
    modulesHeading: "Workspace Modules",
    modulesNote:
      "More race-control modules are in development. This workspace currently shows the session details and driver line-up from OpenF1.",
    backToExplorer: "Session Explorer",
    eventUnavailable: "Event name unavailable.",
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
};

import type { OpenF1ErrorKind } from "../api/client.ts";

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
  roster: {
    heading: string;
    number: string;
    driver: string;
    team: string;
    empty: string;
    teamUnknown: string;
    count: (count: number) => string;
  };
  workspace: {
    modulesHeading: string;
    modulesNote: string;
    backToExplorer: string;
    eventUnavailable: string;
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
};

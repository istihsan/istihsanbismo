import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { pageCopy } from "../../../content/index.ts";
import { useMeetings, useSessions } from "../api/queries.ts";
import { EventList } from "../components/EventList.tsx";
import { OpenSessionBar } from "../components/OpenSessionBar.tsx";
import { Panel } from "../components/Panel.tsx";
import { QueryBoundary, Settle, Skeleton } from "../components/QueryBoundary.tsx";
import { SeasonPicker } from "../components/SeasonPicker.tsx";
import { SessionList } from "../components/SessionList.tsx";
import { useF1Locale } from "../i18n/index.ts";
import {
  FIRST_SEASON,
  readSelection,
  type Selection,
  seasonRange,
  selectionSearch,
} from "../lib/params.ts";
import { queryStatus } from "../lib/queryStatus.ts";
import { useDocumentTitle } from "../lib/useDocumentTitle.ts";

/** On the stacked layout the session panel sits below the event list; bring it up. */
function reveal(panel: HTMLElement | null) {
  if (!panel) return;
  const top = panel.getBoundingClientRect().top;
  if (top >= 0 && top < window.innerHeight * 0.6) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Aligns the panel top (the default); naming that option would make Tailwind emit a utility.
  panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
}

export function ExplorerPage() {
  const { language, copy } = useF1Locale();
  const { explorer } = copy;
  const [searchParams, setSearchParams] = useSearchParams();
  const selection = readSelection(searchParams);
  const meetings = useMeetings(selection.season);
  const meeting = meetings.data?.find((item) => item.key === selection.meeting) ?? null;
  const sessions = useSessions(meeting?.key ?? null);
  const session = sessions.data?.find((item) => item.key === selection.session) ?? null;
  const sessionsPanel = useRef<HTMLElement>(null);
  const previousSeason = selection.season > FIRST_SEASON ? selection.season - 1 : null;
  const [seasonsReady, setSeasonsReady] = useState(false);
  useEffect(() => {
    if (!meetings.isFetched || seasonsReady) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setSeasonsReady(true), reduce ? 0 : 700);
    return () => window.clearTimeout(timer);
  }, [meetings.isFetched, seasonsReady]);

  useDocumentTitle(`${copy.product} — ${pageCopy[language].name}`);

  function select(next: Selection) {
    setSearchParams(selectionSearch(next), { replace: true });
  }

  function chooseSeason(season: number) {
    select({ season, meeting: null, session: null });
  }

  function chooseMeeting(meetingKey: number) {
    select({ season: selection.season, meeting: meetingKey, session: null });
    reveal(sessionsPanel.current);
  }

  function sessionsBody() {
    if (!meeting) {
      if (selection.meeting !== null && meetings.isPending) return <Skeleton rows={6} shape="sessions" />;
      return <p className="f1rc-empty">{explorer.sessionPrompt}</p>;
    }
    return (
      <QueryBoundary query={sessions} copy={copy} rows={6} shape="sessions">
        {(list) =>
          list.length === 0 ? (
            <p className="f1rc-empty">{explorer.emptySessions}</p>
          ) : (
            <SessionList
              sessions={list}
              gmtOffset={meeting.gmtOffset}
              selected={session?.key ?? null}
              onSelect={(sessionKey) =>
                select({ season: selection.season, meeting: meeting.key, session: sessionKey })
              }
              copy={copy}
            />
          )
        }
      </QueryBoundary>
    );
  }

  return (
    <div className="f1rc-page f1rc-enter">
      <header className="f1rc-head">
        <h1 tabIndex={-1} className="f1rc-title">
          {explorer.title}
        </h1>
        <p className="f1rc-lede">{copy.description}</p>
      </header>

      <div className="f1rc-explorer">
        <Panel id="f1rc-season" heading={explorer.seasonHeading} className="f1rc-explorer__seasons">
          <div className="f1rc-season-swap">
            <ul
              className={seasonsReady ? "f1rc-seasons f1rc-seasons--out" : "f1rc-seasons"}
              aria-hidden="true"
            >
              {seasonRange().map((season) => (
                <li key={season}>
                  <span className="f1rc-bone f1rc-bone--season" />
                </li>
              ))}
            </ul>
            {seasonsReady ? (
              <SeasonPicker
                seasons={seasonRange()}
                selected={selection.season}
                onSelect={chooseSeason}
              />
            ) : null}
          </div>
        </Panel>

        <Panel
          id="f1rc-events"
          heading={explorer.eventHeading}
          status={queryStatus(meetings, copy, (list) => explorer.events(list.length))}
          statusError={meetings.isError}
        >
          <Settle phase={meetings.isSuccess ? "ready" : meetings.isError ? "error" : "wait"}>
          <QueryBoundary query={meetings} copy={copy} rows={8} shape="events">
            {(list) =>
              list.length === 0 ? (
                <div className="f1rc-empty">
                  <p>{explorer.emptySeason(selection.season)}</p>
                  {previousSeason ? (
                    <button
                      type="button"
                      className="f1rc-button"
                      onClick={() => chooseSeason(previousSeason)}
                    >
                      {explorer.viewSeason(previousSeason)}
                    </button>
                  ) : null}
                </div>
              ) : (
                <EventList
                  meetings={list}
                  selected={meeting?.key ?? null}
                  onSelect={chooseMeeting}
                  copy={copy}
                />
              )
            }
          </QueryBoundary>
          </Settle>
        </Panel>

        <Panel
          ref={sessionsPanel}
          id="f1rc-sessions"
          heading={explorer.sessionHeading}
          status={
            meeting ? queryStatus(sessions, copy, (list) => explorer.sessions(list.length)) : ""
          }
          statusError={Boolean(meeting) && sessions.isError}
          className="f1rc-explorer__sessions"
          footer={
            <OpenSessionBar language={language} copy={copy} meeting={meeting} session={session} />
          }
        >
          <Settle
            phase={
              !meeting
                ? selection.meeting !== null && meetings.isPending
                  ? "wait"
                  : "prompt"
                : sessions.isSuccess
                  ? "ready"
                  : sessions.isError
                    ? "error"
                    : "wait"
            }
          >
            {sessionsBody()}
          </Settle>
        </Panel>
      </div>
    </div>
  );
}

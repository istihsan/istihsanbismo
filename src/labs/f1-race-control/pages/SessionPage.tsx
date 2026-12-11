import { Link, useParams } from "react-router-dom";
import { Arrow } from "../../../components/Arrow.tsx";
import { useDrivers, useMeetings, useSession } from "../api/queries.ts";
import { DriverRoster } from "../components/DriverRoster.tsx";
import { Panel } from "../components/Panel.tsx";
import {
  QueryBoundary,
  QueryError,
  RetryButton,
  Skeleton,
} from "../components/QueryBoundary.tsx";
import { SessionHeader } from "../components/SessionHeader.tsx";
import { useF1Locale } from "../i18n/index.ts";
import { parsePositiveInt } from "../lib/params.ts";
import { queryStatus, useRetry } from "../lib/queryStatus.ts";
import { useDocumentTitle } from "../lib/useDocumentTitle.ts";
import { explorerPath } from "../paths.ts";

const ROSTER_ID = "f1rc-roster";

export function SessionPage() {
  const { language, copy } = useF1Locale();
  const { sessionKey } = useParams();
  const key = parsePositiveInt(sessionKey);
  const sessionQuery = useSession(key);
  const session = sessionQuery.data ?? null;
  // Event name and roster wait for a real session, so a bad key costs one request at most.
  const meetings = useMeetings(session ? session.year : null);
  const drivers = useDrivers(session ? session.key : null);
  const meeting = meetings.data?.find((item) => item.key === session?.meetingKey) ?? null;
  const sessionRetry = useRetry(sessionQuery);
  const meetingsRetry = useRetry(meetings);

  const state =
    key === null || (sessionQuery.isSuccess && session === null)
      ? "missing"
      : session
        ? "ready"
        : sessionRetry.failed
          ? "error"
          : "loading";

  const eventPending = meetings.isPending && !meetingsRetry.retrying;
  const eventName = meeting?.name ?? (eventPending ? null : (session?.location ?? null));
  const title =
    state === "ready" && session
      ? [eventName, session.name].filter(Boolean).join(" · ")
      : state === "missing"
        ? copy.sessionNotFound.title
        : state === "error"
          ? copy.sessionUnavailable.title
          : copy.states.loadingSession;

  useDocumentTitle(
    session && state === "ready"
      ? `${session.name} · ${[eventName, session.year].filter(Boolean).join(" ")} — ${copy.product}`
      : `${title} — ${copy.product}`,
  );

  const backTo = session
    ? explorerPath(language, { season: session.year, meeting: session.meetingKey, session: session.key })
    : explorerPath(language);

  return (
    <div className="f1rc-page">
      <Link to={backTo} className="f1rc-crumb">
        <Arrow direction="left" />
        {copy.workspace.backToExplorer}
      </Link>

      <SessionHeader title={title} session={state === "ready" ? session : null} copy={copy}>
        {state === "ready" && meetingsRetry.failed ? (
          <p className="f1rc-inline-note">
            {copy.workspace.eventUnavailable}{" "}
            <RetryButton retry={meetingsRetry} copy={copy} className="f1rc-text-button" />
          </p>
        ) : null}
      </SessionHeader>

      {state === "missing" ? <p className="f1rc-lede">{copy.sessionNotFound.body}</p> : null}
      {state === "loading" ? <Skeleton rows={4} /> : null}
      {state === "error" ? <QueryError alert retry={sessionRetry} copy={copy} /> : null}

      {state === "ready" ? (
        <div className="f1rc-workspace">
          <Panel
            id={ROSTER_ID}
            heading={copy.roster.heading}
            status={queryStatus(drivers, copy, (list) => copy.roster.count(list.length))}
            statusError={drivers.isError}
          >
            <QueryBoundary query={drivers} copy={copy} rows={8}>
              {(list) => (
                <DriverRoster drivers={list} copy={copy} labelledBy={`${ROSTER_ID}-heading`} />
              )}
            </QueryBoundary>
          </Panel>
          <Panel id="f1rc-modules" heading={copy.workspace.modulesHeading}>
            <p className="f1rc-note">{copy.workspace.modulesNote}</p>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

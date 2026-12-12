import { Link, useParams } from "react-router-dom";
import { Arrow } from "../../../components/Arrow.tsx";
import { useMeetings, useSession } from "../api/queries.ts";
import { QueryError, RetryButton, Skeleton } from "../components/QueryBoundary.tsx";
import { SessionHeader } from "../components/SessionHeader.tsx";
import { SessionWorkspace } from "../components/SessionWorkspace.tsx";
import { useF1Locale } from "../i18n/index.ts";
import { parsePositiveInt } from "../lib/params.ts";
import { useRetry } from "../lib/queryStatus.ts";
import { useDocumentTitle } from "../lib/useDocumentTitle.ts";
import { explorerPath } from "../paths.ts";

export function SessionPage() {
  const { language, copy } = useF1Locale();
  const { sessionKey } = useParams();
  const key = parsePositiveInt(sessionKey);
  const sessionQuery = useSession(key);
  const session = sessionQuery.data ?? null;
  // Event name and session data wait for a real session, so a bad key costs one request at most.
  const meetings = useMeetings(session ? session.year : null, "now");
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
  const sessionType = state === "ready" && session && eventName ? session.name : null;
  const title =
    state === "ready" && session
      ? (eventName ?? session.name)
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
    <div className="f1rc-page f1rc-session f1rc-enter">
      <Link to={backTo} className="f1rc-crumb">
        <Arrow direction="left" />
        {copy.workspace.backToExplorer}
      </Link>

      <SessionHeader
        title={title}
        sessionType={sessionType}
        session={state === "ready" ? session : null}
        copy={copy}
      >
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

      {state === "ready" && session ? (
        <SessionWorkspace
          key={session.key}
          session={session}
          meeting={meeting}
          meetingPending={eventPending}
          copy={copy}
        />
      ) : null}
    </div>
  );
}

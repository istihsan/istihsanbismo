import type { ReactNode } from "react";
import type { Session } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatLongDate, formatTimeRange, isUpcoming, placeName, zoneCaption } from "../lib/format.ts";
import { StatusTag } from "./StatusTag.tsx";

type SessionHeaderProps = {
  /** One h1 for every state, so focus survives loading → result. */
  title: string;
  /** Session name, once the Grand Prix name is the heading. */
  sessionType: string | null;
  session: Session | null;
  copy: F1Copy;
  children?: ReactNode;
};

export function SessionHeader({ title, sessionType, session, copy, children }: SessionHeaderProps) {
  const { labels, locale } = copy;
  const facts: [string, string | null][] = session
    ? [
        [labels.season, String(session.year)],
        [labels.circuit, session.circuitName],
        [labels.location, placeName(session.location, session.countryName)],
        [labels.date, formatLongDate(locale, session.start, session.gmtOffset)],
        [
          zoneCaption(labels.localTime, session.gmtOffset),
          formatTimeRange(locale, session.start, session.end, session.gmtOffset),
        ],
      ]
    : [];

  return (
    <header className="f1rc-mast">
      <div className="f1rc-mast__top">
        <div className="f1rc-mast__lead">
          <h1 tabIndex={-1} className={session ? "f1rc-title f1rc-mast__name" : "f1rc-title"}>
            {title}
          </h1>
          {sessionType ? <p className="f1rc-mast__type">{sessionType}</p> : null}
        </div>
        {session ? (
          <div className="f1rc-mast__status">
            <span className="f1rc-tag f1rc-tag--muted">{copy.historicalData}</span>
            {session.cancelled || isUpcoming(session.start) ? (
              <StatusTag cancelled={session.cancelled} start={session.start} labels={labels} />
            ) : null}
          </div>
        ) : null}
      </div>
      {children}
      {session ? (
        <dl className="f1rc-facts">
          {facts.map(([label, value]) =>
            value ? (
              <div key={label} className="f1rc-fact">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      ) : null}
    </header>
  );
}

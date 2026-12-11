import type { ReactNode } from "react";
import type { Session } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatLongDate, formatTimeRange, placeName, zoneCaption } from "../lib/format.ts";
import { StatusTag } from "./StatusTag.tsx";

type SessionHeaderProps = {
  /** One h1 for every state, so focus survives loading → result. */
  title: string;
  session: Session | null;
  copy: F1Copy;
  children?: ReactNode;
};

export function SessionHeader({ title, session, copy, children }: SessionHeaderProps) {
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
    <header className="f1rc-head">
      <div className="f1rc-head__line">
        <h1 tabIndex={-1} className="f1rc-title">
          {title}
        </h1>
        {session ? (
          <StatusTag cancelled={session.cancelled} start={session.start} labels={labels} />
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

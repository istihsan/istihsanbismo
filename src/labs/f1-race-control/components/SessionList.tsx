import type { Session } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatSessionDay, formatTimeRange, zoneCaption } from "../lib/format.ts";
import { StatusTag } from "./StatusTag.tsx";

type SessionListProps = {
  sessions: Session[];
  /** The event's offset, for the schedule caption. */
  gmtOffset: string | null;
  selected: number | null;
  onSelect: (sessionKey: number) => void;
  copy: F1Copy;
};

export function SessionList({ sessions, gmtOffset, selected, onSelect, copy }: SessionListProps) {
  const zone = zoneCaption(copy.labels.localTime, gmtOffset ?? sessions[0]?.gmtOffset ?? null);
  return (
    <>
      <p className="f1rc-caption">
        {copy.explorer.scheduleCaption} · {zone}
      </p>
      <ul className="f1rc-list">
        {sessions.map((session) => {
          const offset = session.gmtOffset ?? gmtOffset;
          return (
            <li key={session.key}>
              <button
                type="button"
                className="f1rc-row f1rc-session"
                aria-pressed={session.key === selected}
                onClick={() => onSelect(session.key)}
              >
                <span className="f1rc-session__label">
                  <span className="f1rc-session__name">{session.name}</span>
                  <StatusTag
                    cancelled={session.cancelled}
                    start={session.start}
                    labels={copy.labels}
                  />
                </span>
                <span className="f1rc-session__time">
                  <span>{formatSessionDay(copy.locale, session.start, offset)}</span>
                  <span>{formatTimeRange(copy.locale, session.start, session.end, offset)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

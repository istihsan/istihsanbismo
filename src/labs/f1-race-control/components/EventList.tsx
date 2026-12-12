import type { Meeting } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatDateRange, placeName } from "../lib/format.ts";
import { StatusTag } from "./StatusTag.tsx";

type EventListProps = {
  meetings: Meeting[];
  selected: number | null;
  onSelect: (meetingKey: number) => void;
  copy: F1Copy;
};

function placeLine(meeting: Meeting): string | null {
  const place = placeName(meeting.location, meeting.countryName);
  const circuit = meeting.circuitName !== meeting.location ? meeting.circuitName : null;
  return [place, circuit].filter(Boolean).join(" · ") || null;
}

export function EventList({ meetings, selected, onSelect, copy }: EventListProps) {
  return (
    <ul className="f1rc-list">
      {meetings.map((meeting) => {
        const place = placeLine(meeting);
        return (
          <li key={meeting.key}>
            <button
              type="button"
              className="f1rc-row f1rc-event"
              aria-pressed={meeting.key === selected}
              onClick={() => onSelect(meeting.key)}
            >
              <span className="f1rc-code" aria-hidden="true">
                {meeting.countryCode}
              </span>
              <span className="f1rc-event__main">
                <span className="f1rc-event__name">{meeting.name}</span>
                {place ? <span className="f1rc-event__meta">{place}</span> : null}
              </span>
              <span className="f1rc-event__aside">
                <span className="f1rc-event__date">
                  {formatDateRange(copy.locale, meeting.start, meeting.end, meeting.gmtOffset)}
                </span>
                <StatusTag cancelled={meeting.cancelled} start={meeting.start} labels={copy.labels} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

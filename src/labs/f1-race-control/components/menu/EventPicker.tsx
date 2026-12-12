import { useMemo, useState } from "react";
import type { F1Copy } from "../../i18n/index.ts";
import { formatClock } from "../../lib/format.ts";
import type { FeedTag } from "../../lib/raceControl.ts";
import { MenuShell } from "./MenuShell.tsx";

export type EventChoice = {
  time: number;
  tag: FeedTag;
  message: string | null;
  lap: number | null;
};

type EventPickerProps = {
  id: string;
  events: EventChoice[];
  /** Replay time. The latest event at or before it is marked current. */
  now: number;
  gmtOffset: string | null;
  placeholder: string;
  empty: string;
  onSeek: (time: number) => void;
  copy: F1Copy;
};

function tagText(tag: FeedTag, copy: F1Copy): string {
  return "key" in tag ? copy.feed.tags[tag.key] : tag.raw;
}

/** Key race-control messages, with the real tag, time, lap and message. */
export function EventPicker({
  id,
  events,
  now,
  gmtOffset,
  placeholder,
  empty,
  onSeek,
  copy,
}: EventPickerProps) {
  const [query, setQuery] = useState("");
  const { feed, locale } = copy;
  const needle = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!needle) return events;
    return events.filter((event) => {
      const tag = tagText(event.tag, copy).toLowerCase();
      const clock = (formatClock(locale, event.time, gmtOffset) ?? "").toLowerCase();
      const message = (event.message ?? "").toLowerCase();
      const lap = event.lap === null ? "" : String(event.lap);
      return tag.includes(needle) || clock.includes(needle) || message.includes(needle) || lap.includes(needle);
    });
  }, [copy, events, gmtOffset, locale, needle]);
  const current = [...events].reverse().find((event) => event.time <= now) ?? null;

  return (
    <MenuShell
      id={id}
      className="f1rc-menu--event"
      value={events.length > 0 ? placeholder : empty}
      disabled={events.length === 0}
      panelMinWidth={320}
      optionCount={shown.length}
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
      onPick={(index) => {
        const event = shown[index];
        if (event) onSeek(event.time);
      }}
    >
      {({ active, setActive, listId, pick }) => (
        <>
          {events.length > 6 ? (
            <input
              className="f1rc-menu__search"
              data-menu-focus
              value={query}
              placeholder={feed.searchEvents}
              aria-label={feed.searchEvents}
              onChange={(event) => setQuery(event.target.value)}
            />
          ) : null}
          {shown.length === 0 ? (
            <p className="f1rc-menu__empty">{feed.noResults}</p>
          ) : (
            <ul id={listId} role="listbox" className="f1rc-menu__list" aria-labelledby={id}>
              {shown.map((event, index) => {
                const tag = tagText(event.tag, copy);
                const clock = formatClock(locale, event.time, gmtOffset) ?? "";
                const selected = current?.time === event.time && current.message === event.message;
                return (
                  <li
                    key={`${event.time}-${index}`}
                    id={`${listId}-${index}`}
                    role="option"
                    data-index={index}
                    aria-selected={selected}
                    className={`f1rc-event-option${index === active ? " is-active" : ""}`}
                    onMouseDown={(eventClick) => eventClick.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(index)}
                  >
                    <span className={`f1rc-tag f1rc-tag--${event.tag.tone}`}>{tag}</span>
                    <span className="f1rc-event-option__meta">
                      <span className="f1rc-event-option__time">{clock}</span>
                      {event.lap !== null ? <span>{feed.lap(event.lap)}</span> : null}
                    </span>
                    {event.message ? <span className="f1rc-event-option__message">{event.message}</span> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </MenuShell>
  );
}

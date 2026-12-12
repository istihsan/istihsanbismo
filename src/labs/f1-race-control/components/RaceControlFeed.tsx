import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Session } from "../api/models.ts";
import { useDrivers, useRaceControl } from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import { zoneCaption } from "../lib/format.ts";
import { queryStatus } from "../lib/queryStatus.ts";
import { carNumbersIn, categoriesIn, type FeedFilter, filterFeed } from "../lib/raceControl.ts";
import type { SessionKind } from "../lib/sessionKind.ts";
import { countUpTo } from "../lib/timeIndex.ts";
import { driverIndex } from "../lib/timing.ts";
import { useReplayClock, useReplayTime } from "../replay/ReplayContext.ts";
import { Panel } from "./Panel.tsx";
import { QueryBoundary } from "./QueryBoundary.tsx";
import { RaceControlEntry } from "./RaceControlEntry.tsx";
import { RaceControlFilters } from "./RaceControlFilters.tsx";

type RaceControlFeedProps = { session: Session; kind: SessionKind; copy: F1Copy };

const ALL: FeedFilter = { category: null, car: null };
/** Within this distance of the bottom, new messages keep the list scrolled to the end. */
const PINNED_PX = 48;

export function RaceControlFeed({ session, kind, copy }: RaceControlFeedProps) {
  const { feed } = copy;
  const clock = useReplayClock();
  const time = useReplayTime();
  const messages = useRaceControl(session.key);
  // The tower already asked for the driver list; this reads the same cache entry.
  const drivers = useDrivers(session.key);
  const [filter, setFilter] = useState<FeedFilter>(ALL);
  // Keyed on the count, not the time, so playback rebuilds the list only when a message arrives.
  const count = messages.data ? countUpTo(messages.data, time) : 0;
  const visible = useMemo(() => messages.data?.slice(0, count) ?? [], [messages.data, count]);
  const shown = useMemo(() => filterFeed(visible, filter), [visible, filter]);
  useEffect(() => {
    if (filter.category === null && filter.car === null) return;
    const categories = new Set(categoriesIn(visible).map((item) => item.category));
    const cars = new Set(carNumbersIn(visible));
    const category = filter.category !== null && !categories.has(filter.category) ? null : filter.category;
    const car = filter.car !== null && !cars.has(filter.car) ? null : filter.car;
    if (category !== filter.category || car !== filter.car) setFilter({ category, car });
  }, [visible, filter]);
  const roster = driverIndex(drivers.data);
  const hasMessages = messages.isSuccess && messages.data.length > 0;

  const listRef = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const shownBefore = useRef(shown.length);
  const focusList = useRef(false);

  // Scrolls the list itself, never the page, and never smoothly.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (clock && list && pinned.current && shown.length > shownBefore.current) {
      list.scrollTop = list.scrollHeight;
    }
    shownBefore.current = shown.length;
  }, [clock, shown.length]);

  // "Show all messages" removes itself; focus moves to the list it reveals.
  useEffect(() => {
    if (!focusList.current) return;
    focusList.current = false;
    listRef.current?.focus();
  }, [filter]);

  function showAll() {
    focusList.current = true;
    setFilter(ALL);
  }

  function content() {
    if (visible.length === 0) return <p className="f1rc-empty">{feed.noneYet}</p>;
    if (shown.length === 0) {
      return (
        <div className="f1rc-empty">
          <p>{feed.noMatch}</p>
          <button type="button" className="f1rc-button" onClick={showAll}>
            {feed.showAll}
          </button>
        </div>
      );
    }
    const last = shown.length - 1;
    return (
      <div
        ref={listRef}
        className="f1rc-scroll f1rc-feed"
        role="region"
        aria-label={feed.listLabel}
        tabIndex={0}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          pinned.current = scrollHeight - scrollTop - clientHeight <= PINNED_PX;
        }}
      >
        <ol className="f1rc-feed__list">
          {shown.map((message, index) => (
            <RaceControlEntry
              key={`${message.date}-${index}`}
              message={message}
              driver={message.driverNumber === null ? undefined : roster.get(message.driverNumber)}
              sprint={kind === "sprint-qualifying"}
              gmtOffset={session.gmtOffset}
              latest={clock !== null && index === last}
              onSeek={clock ? clock.seek : undefined}
              copy={copy}
            />
          ))}
        </ol>
      </div>
    );
  }

  return (
    <Panel
      id="f1rc-feed"
      heading={feed.heading}
      status={queryStatus(messages, copy, () => feed.count(shown.length, visible.length))}
      statusError={messages.isError}
      statusLive={clock === null}
      index="04"
      className="f1rc-area-feed f1rc-panel--log"
      footer={
        hasMessages ? (
          <p className="f1rc-panel__note">
            {copy.common.times(zoneCaption(copy.labels.localTime, session.gmtOffset))}
          </p>
        ) : null
      }
    >
      <QueryBoundary query={messages} copy={copy} rows={6}>
        {(list) =>
          list.length === 0 ? (
            <p className="f1rc-empty">{feed.empty}</p>
          ) : (
            <>
              <RaceControlFilters
                messages={visible}
                filter={filter}
                onChange={setFilter}
                drivers={roster}
                copy={copy}
              />
              {content()}
            </>
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

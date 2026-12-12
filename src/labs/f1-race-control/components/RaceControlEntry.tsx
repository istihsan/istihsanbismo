import { memo } from "react";
import type { Driver, RaceControlMessage } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatClock } from "../lib/format.ts";
import { feedTag, labelFor } from "../lib/raceControl.ts";
import { DriverChip } from "./DriverIdentity.tsx";
import { Missing } from "./Missing.tsx";

type RaceControlEntryProps = {
  message: RaceControlMessage;
  driver: Driver | undefined;
  /** Qualifying phases read SQ1–SQ3 in Sprint Qualifying. */
  sprint: boolean;
  gmtOffset: string | null;
  /** The newest message shown at replay time. */
  latest: boolean;
  /** Present during a replay: the time becomes a button that jumps there. */
  onSeek?: (time: number) => void;
  copy: F1Copy;
};

/** OpenF1's message is shown exactly as sent; the tag only labels it. */
export const RaceControlEntry = memo(function RaceControlEntry({
  message,
  driver,
  sprint,
  gmtOffset,
  latest,
  onSeek,
  copy,
}: RaceControlEntryProps) {
  const { feed, common } = copy;
  const clock = formatClock(copy.locale, message.date, gmtOffset);
  const time = <time dateTime={message.date}>{clock}</time>;
  const tag = feedTag(message);
  const { scope, sector, driverNumber, qualifyingPhase, lapNumber } = message;
  const when =
    qualifyingPhase !== null
      ? common.phase(qualifyingPhase, sprint)
      : lapNumber !== null
        ? feed.lap(lapNumber)
        : null;
  // "Sector 7" and the car already say what a Sector or Driver scope would.
  const scopeShown =
    scope !== null &&
    !(scope === "Sector" && sector !== null) &&
    !(scope === "Driver" && driverNumber !== null);

  return (
    <li className={latest ? "f1rc-entry f1rc-entry--latest" : "f1rc-entry"}>
      <p className="f1rc-entry__when">
        {onSeek ? (
          <button
            type="button"
            className="f1rc-entry__seek"
            aria-label={feed.jumpTo(clock ?? message.date)}
            onClick={() => onSeek(Date.parse(message.date))}
          >
            {time}
          </button>
        ) : (
          time
        )}
        {when ? <span className="f1rc-entry__lap">{when}</span> : null}
      </p>
      <div className="f1rc-entry__body">
        <p className="f1rc-entry__meta">
          {latest ? <span className="f1rc-entry__latest">{feed.latestTag}</span> : null}
          {tag ? (
            <span className={`f1rc-tag f1rc-tag--${tag.tone}`}>
              {"key" in tag ? feed.tags[tag.key] : tag.raw}
            </span>
          ) : null}
          {sector !== null ? <span>{feed.sector(sector)}</span> : null}
          {scopeShown ? <span>{labelFor(feed.scopes, scope)}</span> : null}
          {driverNumber !== null ? (
            <DriverChip driver={driver} numberLabel={feed.car(driverNumber)} />
          ) : null}
        </p>
        <p className="f1rc-entry__message">{message.message ?? <Missing label={common.noData} />}</p>
      </div>
    </li>
  );
});

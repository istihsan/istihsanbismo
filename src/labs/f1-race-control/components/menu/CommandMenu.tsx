import type { Driver } from "../../api/models.ts";
import type { F1Copy } from "../../i18n/index.ts";
import { formatClock } from "../../lib/format.ts";
import { Swatch } from "../DriverIdentity.tsx";
import { MenuShell } from "./MenuShell.tsx";

export type PitChoice = {
  time: number;
  lap: number | null;
  driverNumber: number;
  driver: Driver | null;
};

type CommandMenuProps = {
  id: string;
  stops: PitChoice[];
  now: number;
  gmtOffset: string | null;
  placeholder: string;
  empty: string;
  onSeek: (time: number) => void;
  copy: F1Copy;
};

/** Pit stops as commands. Same-lap stops share a heading and stay separate choices. */
export function CommandMenu({ id, stops, now, gmtOffset, placeholder, empty, onSeek, copy }: CommandMenuProps) {
  const { feed, locale } = copy;
  const current = [...stops].reverse().find((stop) => stop.time <= now) ?? null;
  let cursor = -1;
  const groups: { key: string; label: string; rows: { stop: PitChoice; index: number }[] }[] = [];
  for (const stop of stops) {
    cursor += 1;
    const label = stop.lap === null ? (formatClock(locale, stop.time, gmtOffset) ?? "") : copy.replay.lap(stop.lap, null);
    const key = stop.lap === null ? `t-${stop.time}` : `l-${stop.lap}`;
    const last = groups[groups.length - 1];
    const row = { stop, index: cursor };
    if (last && last.key === key) last.rows.push(row);
    else groups.push({ key, label, rows: [row] });
  }

  return (
    <MenuShell
      id={id}
      className="f1rc-menu--command"
      value={stops.length > 0 ? placeholder : empty}
      disabled={stops.length === 0}
      panelMinWidth={280}
      optionCount={stops.length}
      onPick={(index) => {
        const stop = stops[index];
        if (stop) onSeek(stop.time);
      }}
    >
      {({ active, setActive, listId, pick }) => (
        <ul id={listId} role="listbox" className="f1rc-menu__list" aria-labelledby={id}>
          {groups.flatMap((group) => [
            <li key={group.key} className="f1rc-command__lap" role="presentation">
              {group.label}
            </li>,
            ...group.rows.map(({ stop, index }) => {
              const code = stop.driver?.acronym ?? `#${stop.driverNumber}`;
              const team = stop.driver?.teamName;
              const selected = current?.time === stop.time && current.driverNumber === stop.driverNumber;
              const name = [group.label, code, feed.car(stop.driverNumber), team].filter(Boolean).join(", ");
              return (
                <li key={`${stop.time}-${stop.driverNumber}-${index}`}>
                  <button
                    type="button"
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={selected}
                    aria-label={name}
                    className={`f1rc-command__row${index === active ? " is-active" : ""}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(index)}
                  >
                    <Swatch colour={stop.driver?.teamColour ?? null} />
                    <span className="f1rc-command__code">{code}</span>
                    <span className="f1rc-command__no">{stop.driverNumber}</span>
                    {team ? <span className="f1rc-command__team">{team}</span> : null}
                  </button>
                </li>
              );
            }),
          ])}
        </ul>
      )}
    </MenuShell>
  );
}

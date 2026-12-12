import { useMemo, useState } from "react";
import type { Driver } from "../../api/models.ts";
import type { F1Copy } from "../../i18n/index.ts";
import { Swatch } from "../DriverIdentity.tsx";
import { MenuShell } from "./MenuShell.tsx";

type DriverPickerProps = {
  id: string;
  cars: number[];
  drivers: Map<number, Driver>;
  /** Selected car number, or null for every driver. */
  car: number | null;
  /** Replaces "every driver" when a choice is required, such as the telemetry bench. */
  emptyLabel?: string;
  describedBy?: string;
  onChange: (car: number | null) => void;
  copy: F1Copy;
};

function matches(driver: Driver | undefined, car: number, needle: string): boolean {
  if (!needle) return true;
  const haystack = [String(car), driver?.acronym, driver?.fullName, driver?.teamName]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

/** Searchable driver filter. Team colour is the validated swatch, or the neutral fallback. */
export function DriverPicker({ id, cars, drivers, car, describedBy, emptyLabel, onChange, copy }: DriverPickerProps) {
  const [query, setQuery] = useState("");
  const { feed } = copy;
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => cars.filter((number) => matches(drivers.get(number), number, needle)),
    [cars, drivers, needle],
  );
  const selected = car === null ? null : drivers.get(car);
  const value =
    car === null
      ? (emptyLabel ?? feed.allDrivers)
      : selected?.acronym
        ? `${selected.acronym} · ${selected.fullName}`
        : feed.car(car);

  return (
    <MenuShell
      id={id}
      className="f1rc-menu--driver"
      align="end"
      value={value}
      describedBy={describedBy}
      panelMinWidth={300}
      optionCount={shown.length}
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
      onPick={(index) => {
        const number = shown[index];
        if (number !== undefined) onChange(number);
      }}
    >
      {({ active, setActive, listId, pick, close }) => (
        <>
          <div className="f1rc-filter__bar">
            <input
              className="f1rc-menu__search"
              data-menu-focus
              value={query}
              placeholder={feed.searchDrivers}
              aria-label={feed.searchDrivers}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button
              type="button"
              className="f1rc-text-button"
              data-menu-action
              disabled={car === null}
              onClick={() => {
                onChange(null);
                close();
              }}
            >
              {feed.clear}
            </button>
          </div>
          {shown.length === 0 ? (
            <p className="f1rc-menu__empty">{feed.noResults}</p>
          ) : (
            <ul id={listId} role="listbox" className="f1rc-menu__list" aria-labelledby={id}>
              {shown.map((number, index) => {
                const driver = drivers.get(number);
                const code = driver?.acronym ?? "—";
                return (
                  <li key={number}>
                    <button
                      type="button"
                      id={`${listId}-${index}`}
                      role="option"
                      data-index={index}
                      aria-selected={car === number}
                      className={`f1rc-driver-option${index === active ? " is-active" : ""}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => pick(index)}
                    >
                      <Swatch colour={driver?.teamColour ?? null} />
                      <span className="f1rc-driver-option__no">{number}</span>
                      <span className="f1rc-driver-option__code">{code}</span>
                      <span className="f1rc-driver-option__who">
                        <span>{driver?.fullName ?? feed.car(number)}</span>
                        {driver?.teamName ? <span className="f1rc-driver-option__team">{driver.teamName}</span> : null}
                      </span>
                    </button>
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

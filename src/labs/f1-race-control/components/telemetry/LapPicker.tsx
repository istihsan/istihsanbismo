import type { Lap } from "../../api/modelsReplay.ts";
import type { TelemetryCopy } from "../../i18n/types-telemetry.ts";
import { MenuShell } from "../menu/MenuShell.tsx";

type LapPickerProps = {
  id: string;
  laps: Lap[];
  value: number | null;
  copy: TelemetryCopy["telemetry"];
  onChange: (lap: number) => void;
};

function label(lap: Lap, copy: TelemetryCopy["telemetry"]): string {
  if (lap.lapNumber === null) return copy.selectLap;
  const name = copy.lap(lap.lapNumber);
  return lap.pitOut ? `${name} · ${copy.pitOut}` : name;
}

/** Numbered laps for one driver. A race is too long for a pill row, so this is the shared menu. */
export function LapPicker({ id, laps, value, copy, onChange }: LapPickerProps) {
  const numbered = laps.filter((lap) => lap.lapNumber !== null);
  const current = numbered.find((lap) => lap.lapNumber === value) ?? null;
  return (
    <MenuShell
      id={id}
      className="f1rc-menu--filter"
      value={current ? label(current, copy) : copy.selectLap}
      disabled={numbered.length === 0}
      optionCount={numbered.length}
      onPick={(index) => {
        const lap = numbered[index]?.lapNumber;
        if (lap != null) onChange(lap);
      }}
    >
      {({ active, setActive, listId, pick }) => (
        <ul id={listId} role="listbox" className="f1rc-menu__list" aria-labelledby={id}>
          {numbered.map((lap, index) => (
            <li key={lap.lapNumber}>
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                data-index={index}
                aria-selected={lap.lapNumber === value}
                className={`f1rc-lap-option${index === active ? " is-active" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(index)}
              >
                {label(lap, copy)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </MenuShell>
  );
}

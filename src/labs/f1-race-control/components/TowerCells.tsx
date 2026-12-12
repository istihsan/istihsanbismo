import type { Driver } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { Swatch } from "./DriverIdentity.tsx";

/** Pos, No., Driver and Team headers, shared by both tower views. */
export function TowerHeadCells({ copy }: { copy: F1Copy }) {
  const { columns } = copy.tower;
  return (
    <>
      <th scope="col" className="f1rc-table__num f1rc-tower__pos" aria-sort="ascending">
        {columns.position}
      </th>
      <th scope="col" className="f1rc-table__num f1rc-tower__wide">
        {columns.number}
      </th>
      <th scope="col" className="f1rc-tower__driver">
        {columns.driver}
      </th>
      <th scope="col" className="f1rc-tower__wide">
        {columns.team}
      </th>
    </>
  );
}

type TowerIdentityCellsProps = {
  driverNumber: number;
  driver: Driver | null;
  /** When given, the driver cell is a toggle that selects the car for the replay. */
  selection?: { pressed: boolean; toggle: () => void };
  copy: F1Copy;
};

/**
 * No., Driver and Team cells. In a narrow tower the number and team columns hide,
 * so the car number and team name move into the driver cell.
 */
export function TowerIdentityCells({ driverNumber, driver, selection, copy }: TowerIdentityCellsProps) {
  const { tower } = copy;
  const name = driver ? driver.fullName : tower.driverUnknown;
  const code = driver?.acronym && driver.acronym !== name ? driver.acronym : null;
  const team = driver?.teamName ?? null;
  const identity = (
    <>
      <Swatch colour={driver?.teamColour ?? null} />
      <span className="f1rc-tower__who">
        <span className="f1rc-tower__codes">
          {code ? <span className="f1rc-driver__code">{code}</span> : null}
          <span className="f1rc-tower__no">{driverNumber}</span>
        </span>
        <span className="f1rc-tower__meta">
          <span className={code ? "f1rc-tower__name" : driver ? undefined : "f1rc-muted"}>{name}</span>
          <span className="f1rc-tower__team">{team ?? tower.teamUnknown}</span>
        </span>
      </span>
    </>
  );
  return (
    <>
      <td className="f1rc-table__num f1rc-tower__wide">{driverNumber}</td>
      <th scope="row" className="f1rc-tower__driver">
        {selection ? (
          <button
            type="button"
            className="f1rc-tower__id f1rc-tower__select"
            aria-pressed={selection.pressed}
            title={tower.selectDriver(name)}
            onClick={selection.toggle}
          >
            {identity}
          </button>
        ) : (
          <span className="f1rc-tower__id">{identity}</span>
        )}
      </th>
      <td className="f1rc-tower__wide">
        {team ?? <span className="f1rc-muted">{tower.teamUnknown}</span>}
      </td>
    </>
  );
}

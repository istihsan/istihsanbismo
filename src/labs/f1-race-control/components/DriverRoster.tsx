import type { Driver } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";

type DriverRosterProps = {
  drivers: Driver[];
  copy: F1Copy;
  /** Id of the panel heading that names the table. */
  labelledBy: string;
};

export function DriverRoster({ drivers, copy, labelledBy }: DriverRosterProps) {
  const { roster } = copy;
  if (drivers.length === 0) return <p className="f1rc-empty">{roster.empty}</p>;

  return (
    <table className="f1rc-table" aria-labelledby={labelledBy}>
      <thead>
        <tr>
          <th scope="col" className="f1rc-table__num">
            {roster.number}
          </th>
          <th scope="col">{roster.driver}</th>
          <th scope="col">{roster.team}</th>
        </tr>
      </thead>
      <tbody>
        {drivers.map((driver) => (
          <tr key={driver.number}>
            <td className="f1rc-table__num">{driver.number}</td>
            <th scope="row" className="f1rc-driver">
              {driver.acronym && driver.acronym !== driver.fullName ? (
                <span className="f1rc-driver__code">{driver.acronym}</span>
              ) : null}
              <span className="f1rc-driver__name">{driver.fullName}</span>
            </th>
            <td>
              <span className="f1rc-team">
                <span
                  className="f1rc-swatch"
                  aria-hidden="true"
                  style={{ backgroundColor: driver.teamColour ?? "var(--f1-swatch-fallback)" }}
                />
                <span className={driver.teamName ? undefined : "f1rc-muted"}>
                  {driver.teamName ?? roster.teamUnknown}
                </span>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

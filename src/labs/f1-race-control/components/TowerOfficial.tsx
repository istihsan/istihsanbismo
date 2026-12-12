import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { ClassificationEntry, Driver } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import type { SessionKind } from "../lib/sessionKind.ts";
import {
  buildOfficialRows,
  isLeader,
  type OfficialLayout,
  officialLayout,
  type OfficialRow,
  phaseCount,
  resultStatus,
} from "../lib/timing.ts";
import { formatGap, formatTime } from "../lib/timingFormat.ts";
import { Missing } from "./Missing.tsx";
import { QueryBoundary } from "./QueryBoundary.tsx";
import { TowerHeadCells, TowerIdentityCells } from "./TowerCells.tsx";

type TowerOfficialProps = {
  results: UseQueryResult<ClassificationEntry[]>;
  drivers: Driver[];
  kind: SessionKind;
  caption: string;
  copy: F1Copy;
  labelledBy: string;
};

/** The final classification; it never follows replay time. */
export function TowerOfficial({ results, drivers, kind, caption, copy, labelledBy }: TowerOfficialProps) {
  return (
    <QueryBoundary query={results} copy={copy} rows={10}>
      {(entries) =>
        entries.length === 0 ? (
          <p className="f1rc-empty">{copy.tower.officialMissing}</p>
        ) : (
          <OfficialTable
            rows={buildOfficialRows(drivers, entries)}
            layout={officialLayout(kind, entries)}
            phases={phaseCount(entries)}
            sprint={kind === "sprint-qualifying"}
            caption={caption}
            copy={copy}
            labelledBy={labelledBy}
          />
        )
      }
    </QueryBoundary>
  );
}

type OfficialTableProps = {
  rows: OfficialRow[];
  layout: OfficialLayout;
  phases: number;
  sprint: boolean;
  caption: string;
  copy: F1Copy;
  labelledBy: string;
};

function OfficialTable({ rows, layout, phases, sprint, caption, copy, labelledBy }: OfficialTableProps) {
  const { tower, common } = copy;
  const { columns } = tower;
  const dash = <Missing label={common.noData} />;
  const phaseIndexes = Array.from({ length: phases }, (_, index) => index);

  const headings =
    layout === "race"
      ? [columns.laps, columns.time]
      : layout === "phases"
        ? [...phaseIndexes.map((index) => common.phase(index + 1, sprint)), columns.laps]
        : [columns.best, columns.gap, columns.laps];

  function values(row: OfficialRow): ReactNode[] {
    const duration = row.durations[0] ?? null;
    const gap = row.gaps[0] ?? null;
    const laps = row.laps ?? dash;
    if (layout === "phases") {
      return [...phaseIndexes.map((index) => formatTime(row.durations[index] ?? null) ?? dash), laps];
    }
    // P1 also counts when OpenF1 sends the winner's gap as null rather than 0.
    const first = isLeader(gap) || (row.position === 1 && gap === null);
    // The race winner's line carries the total time; everyone else, the gap to it.
    if (layout === "race") {
      return [laps, first ? (formatTime(duration) ?? dash) : (formatGap(gap) ?? dash)];
    }
    const leader = <span className="f1rc-leader">{tower.leader}</span>;
    return [formatTime(duration) ?? dash, first ? leader : (formatGap(gap) ?? dash), laps];
  }

  const positionAndStatus = rows.some((row) => row.position !== null && resultStatus(row) !== null);

  return (
    <>
      <p className="f1rc-caption">{caption}</p>
      <div className="f1rc-scroll" role="region" aria-labelledby={labelledBy} tabIndex={0}>
        <table
          className={`f1rc-table f1rc-tower${positionAndStatus ? " f1rc-tower--status" : ""}`}
          aria-labelledby={labelledBy}
        >
          <thead>
            <tr>
              <TowerHeadCells copy={copy} />
              {headings.map((heading) => (
                <th key={heading} scope="col" className="f1rc-table__num">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const status = resultStatus(row);
              return (
                <tr key={row.driverNumber}>
                  <td
                    className={`f1rc-table__num f1rc-tower__pos${
                      row.position === 1 ? " p1" : row.position === 2 ? " p2" : row.position === 3 ? " p3" : ""
                    }`}
                  >
                    {row.position ?? (status ? null : dash)}
                    {row.position !== null && status ? " " : null}
                    {status ? (
                      <span className={`f1rc-tag f1rc-tag--${status === "dsq" ? "red" : "muted"}`}>
                        {tower.status[status]}
                      </span>
                    ) : null}
                  </td>
                  <TowerIdentityCells driverNumber={row.driverNumber} driver={row.driver} copy={copy} />
                  {values(row).map((value, index) => (
                    <td key={index} className="f1rc-table__num">
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

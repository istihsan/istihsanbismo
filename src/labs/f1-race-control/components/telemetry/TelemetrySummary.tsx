import type { CSSProperties } from "react";
import type { Driver, Stint } from "../../api/models.ts";
import type { Lap } from "../../api/modelsReplay.ts";
import type { TelemetryCopy } from "../../i18n/types-telemetry.ts";
import { formatDecimal } from "../../lib/format.ts";
import { split, traceColour } from "../../lib/telemetry.ts";
import { formatTime } from "../../lib/timingFormat.ts";
import { Missing } from "../Missing.tsx";

type Side = {
  driver: Driver | undefined;
  number: number;
  lap: Lap | null;
  stint: Stint | null;
};

type TelemetrySummaryProps = {
  sides: [Side] | [Side, Side];
  locale: string;
  noData: string;
  copy: TelemetryCopy["telemetry"];
};

function who(side: Side): string {
  return side.driver?.acronym ?? `#${side.number}`;
}

function nameStyle(side: Side): CSSProperties | undefined {
  const colour = traceColour(side.driver?.teamColour ?? null);
  return colour ? { color: colour } : undefined;
}

function timeCell(value: number | null, noData: string) {
  const text = formatTime(value);
  return text ?? <Missing label={noData} />;
}

function speedCell(value: number | null, locale: string, noData: string) {
  return value === null ? <Missing label={noData} /> : formatDecimal(locale, value, 0);
}

/** Lap, sector and stint facts. A delta is shown only when both drivers recorded the value. */
export function TelemetrySummary({ sides, locale, noData, copy }: TelemetrySummaryProps) {
  const [a, b] = sides;
  const pair = b !== undefined;
  const rows: {
    label: string;
    a: number | null;
    b: number | null;
    kind: "time" | "speed";
  }[] = [
    { label: copy.lapTime, a: a.lap?.duration ?? null, b: b?.lap?.duration ?? null, kind: "time" },
    { label: copy.sector1, a: a.lap?.sector1 ?? null, b: b?.lap?.sector1 ?? null, kind: "time" },
    { label: copy.sector2, a: a.lap?.sector2 ?? null, b: b?.lap?.sector2 ?? null, kind: "time" },
    { label: copy.sector3, a: a.lap?.sector3 ?? null, b: b?.lap?.sector3 ?? null, kind: "time" },
    { label: copy.intermediate1, a: a.lap?.speedI1 ?? null, b: b?.lap?.speedI1 ?? null, kind: "speed" },
    { label: copy.intermediate2, a: a.lap?.speedI2 ?? null, b: b?.lap?.speedI2 ?? null, kind: "speed" },
    { label: copy.speedTrap, a: a.lap?.speedTrap ?? null, b: b?.lap?.speedTrap ?? null, kind: "speed" },
  ];

  return (
    <div className="f1rc-telemetry__summary">
      <h3 className="f1rc-telemetry__subhead">{copy.sectors}</h3>
      <table className="f1rc-telemetry__table">
        <thead>
          <tr>
            <th scope="col">{copy.sectors}</th>
            <th scope="col" style={nameStyle(a)}>{who(a)}</th>
            {pair && b ? <th scope="col" style={nameStyle(b)}>{who(b)}</th> : null}
            {pair ? <th scope="col">{copy.compareDrivers}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const delta = pair ? split(row.a, row.b, row.kind === "time") : null;
            const leader = delta && b ? (delta.leader === "a" ? who(a) : who(b)) : null;
            const amount =
              delta === null
                ? null
                : row.kind === "time"
                  ? formatTime(delta.gap)
                  : `${formatDecimal(locale, delta.gap, 0)} ${copy.kmh}`;
            return (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.kind === "time" ? timeCell(row.a, noData) : speedCell(row.a, locale, noData)}</td>
                {pair ? (
                  <td>{row.kind === "time" ? timeCell(row.b, noData) : speedCell(row.b, locale, noData)}</td>
                ) : null}
                {pair ? (
                  <td>
                    {leader && amount
                      ? row.kind === "time"
                        ? copy.fasterBy(leader, amount)
                        : copy.higherBy(leader, amount)
                      : copy.noDelta}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="f1rc-telemetry__stints">
        {sides.map((side) => (
          <li key={side.number}>
            <span className="f1rc-telemetry__who" style={nameStyle(side)}>{who(side)}</span>
            {side.stint ? (
              <>
                <span>{copy.stintNumber(side.stint.stintNumber)}</span>
                <span>{side.stint.compound ?? <Missing label={noData} />}</span>
                <span>
                  {side.stint.tyreAgeAtStart === null ? (
                    <Missing label={noData} />
                  ) : (
                    copy.ageAtStart(side.stint.tyreAgeAtStart)
                  )}
                </span>
              </>
            ) : (
              <Missing label={noData} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

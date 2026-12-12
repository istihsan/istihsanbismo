import type { UseQueryResult } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";
import type { IntervalRecord } from "../api/models.ts";
import type { Lap, TimeSeries } from "../api/modelsReplay.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatClock, zoneCaption } from "../lib/format.ts";
import type { RetryState } from "../lib/queryStatus.ts";
import { isLeader, type TowerColumns, type TowerRow } from "../lib/timing.ts";
import { formatGap, formatTime } from "../lib/timingFormat.ts";
import { Missing } from "./Missing.tsx";
import { RetryButton } from "./QueryBoundary.tsx";
import { TowerHeadCells, TowerIdentityCells } from "./TowerCells.tsx";

type Optional<T> = { query: UseQueryResult<T>; retry: RetryState };

type TowerSelection = { selected: number | null; toggle: (driver: number) => void };

type TowerLatestProps = {
  rows: TowerRow[];
  columns: TowerColumns;
  gmtOffset: string | null;
  /** ISO instant of the newest record behind the order. */
  through: string | null;
  /** The order follows replay time rather than showing the latest data. */
  replaying: boolean;
  /** OpenF1 has no position records for the whole session. */
  noPositions: boolean;
  /** Null when the session type has no interval records to ask for. */
  intervals: Optional<TimeSeries<IntervalRecord>> | null;
  laps: Optional<Lap[]>;
  /** Null without a replay: names are not selectable. */
  selection: TowerSelection | null;
  copy: F1Copy;
  /** Id of the panel heading that names the table. */
  labelledBy: string;
  /** Drivers whose rows should move from their previous place. Empty skips the move. */
  moving: ReadonlySet<number>;
  /** Drivers who gained the place in the recorded exchange. */
  overtaking: ReadonlySet<number>;
  /** Official finishing place, when OpenF1 has published one. */
  officialPlace: Map<number, number> | null;
};

type Notice = { key: string; text: string; retry?: RetryState };

export function TowerLatest({
  rows,
  columns,
  gmtOffset,
  through,
  replaying,
  noPositions,
  intervals,
  laps,
  selection,
  copy,
  labelledBy,
  moving,
  overtaking,
  officialPlace,
}: TowerLatestProps) {
  const { tower, common, exchange } = copy;
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const previousTop = useRef<Map<number, number>>(new Map());
  const order = rows.map((row) => row.driverNumber).join(",");

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    let cancelled = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<number, number>();
    for (const row of body.querySelectorAll<HTMLElement>("tr[data-driver]")) {
      const driver = Number(row.dataset.driver);
      const top = row.offsetTop;
      next.set(driver, top);
      const before = previousTop.current.get(driver);
      if (reduce || !moving.has(driver) || before === undefined || before === top) continue;
      const delta = before - top;
      const cells = [...row.children].filter((cell): cell is HTMLElement => cell instanceof HTMLElement);
      for (const cell of cells) {
        cell.style.transition = "none";
        cell.style.transform = `translateY(${delta}px)`;
      }
      requestAnimationFrame(() => {
        if (cancelled) return;
        for (const cell of cells) {
          cell.style.transition = "transform 380ms cubic-bezier(0.22, 1, 0.36, 1)";
          cell.style.transform = "";
        }
      });
    }
    previousTop.current = next;
    return () => {
      cancelled = true;
    };
  }, [order, moving]);
  if (rows.length === 0) return <p className="f1rc-empty">{tower.empty}</p>;

  const headings = tower.columns;
  const dash = <Missing label={common.noData} />;

  const lead = replaying ? tower.atReplayTime : tower.historical;
  const clock = formatClock(copy.locale, through, gmtOffset);
  const caption = clock
    ? [lead, tower.updatedThrough(clock), zoneCaption(copy.labels.localTime, gmtOffset)].join(" · ")
    : lead;

  const notices: Notice[] = [];
  if (noPositions) notices.push({ key: "positions", text: tower.noPositions });
  if (!intervals) notices.push({ key: "intervals", text: tower.intervalsRaceOnly });
  else if (intervals.retry.failed) {
    notices.push({ key: "intervals", text: tower.intervalsFailed, retry: intervals.retry });
  } else if (intervals.query.isPending) {
    notices.push({ key: "intervals", text: tower.intervalsLoading });
  } else if (!columns.intervals) notices.push({ key: "intervals", text: tower.intervalsMissing });
  if (laps.retry.failed) notices.push({ key: "laps", text: tower.lapsFailed, retry: laps.retry });
  else if (laps.query.isPending) notices.push({ key: "laps", text: tower.lapsLoading });
  else if (!columns.best) notices.push({ key: "laps", text: tower.lapsMissing });

  return (
    <>
      <p className="f1rc-caption">{caption}</p>
      {notices.length > 0 ? (
        <ul className="f1rc-notices">
          {notices.map((notice) => (
            <li key={notice.key}>
              {notice.text}
              {notice.retry ? (
                <>
                  {" "}
                  <RetryButton retry={notice.retry} copy={copy} className="f1rc-text-button" />
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="f1rc-scroll" role="region" aria-labelledby={labelledBy} tabIndex={0}>
        <table className="f1rc-table f1rc-tower" aria-labelledby={labelledBy}>
          <thead>
            <tr>
              <TowerHeadCells copy={copy} />
              {columns.intervals ? (
                <>
                  <th scope="col" className="f1rc-table__num">
                    {headings.interval}
                  </th>
                  <th scope="col" className="f1rc-table__num">
                    {headings.gap}
                  </th>
                </>
              ) : null}
              {columns.last ? (
                <th scope="col" className="f1rc-table__num">
                  {headings.last}
                </th>
              ) : null}
              {columns.best ? (
                <th scope="col" className="f1rc-table__num">
                  {headings.best}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody ref={bodyRef}>
            {rows.map((row) => {
              const leader = isLeader(row.gapToLeader);
              const selected = selection?.selected === row.driverNumber;
              const place = row.position;
              const official = officialPlace?.get(row.driverNumber) ?? null;
              const delta = place !== null && official !== null ? official - place : null;
              const podium = place === 1 ? " p1" : place === 2 ? " p2" : place === 3 ? " p3" : "";
              const gained = overtaking.has(row.driverNumber);
              const hot = moving.has(row.driverNumber) ? (gained ? " is-overtaking" : " is-overtaken") : "";
              return (
                <tr
                  key={row.driverNumber}
                  data-driver={row.driverNumber}
                  className={`${selected ? "f1rc-tower__row--selected" : ""}${hot}`.trim() || undefined}
                >
                  <td className={`f1rc-table__num f1rc-tower__pos${podium}`}>
                    <span className={hot ? "f1rc-tower__pos-roll" : undefined}>{place ?? dash}</span>
                    {delta !== null && delta !== 0 ? (
                      <span className="f1rc-tower__delta">
                        {exchange.places(delta)}
                        <span className="f1rc-sr">
                          {delta > 0 ? exchange.ahead : exchange.behind}
                        </span>
                      </span>
                    ) : null}
                  </td>
                  <TowerIdentityCells
                    driverNumber={row.driverNumber}
                    driver={row.driver}
                    selection={
                      selection
                        ? { pressed: selected, toggle: () => selection.toggle(row.driverNumber) }
                        : undefined
                    }
                    copy={copy}
                  />
                  {columns.intervals ? (
                    <>
                      <td className="f1rc-table__num">
                        {leader ? dash : (formatGap(row.interval) ?? dash)}
                      </td>
                      <td className="f1rc-table__num">
                        {leader ? (
                          <span className="f1rc-leader">{tower.leader}</span>
                        ) : (
                          (formatGap(row.gapToLeader) ?? dash)
                        )}
                      </td>
                    </>
                  ) : null}
                  {columns.last ? (
                    <td className="f1rc-table__num">{formatTime(row.last) ?? dash}</td>
                  ) : null}
                  {columns.best ? (
                    <td className="f1rc-table__num">{formatTime(row.best) ?? dash}</td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

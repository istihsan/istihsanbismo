import type { Latest } from "../api/models.ts";
import type { DriverSeries, TimeSeries } from "../api/modelsReplay.ts";

type Dated = { date: string };
type DriverDated = Dated & { driverNumber: number };

/** Index of the last time at or before `t` in ascending `times`, or -1. */
export function lastAtOrBefore(times: ArrayLike<number>, t: number): number {
  let low = 0;
  let high = times.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (times[middle] <= t) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/** Groups by car and sorts by time. The sort is stable, so on a tie the later array item wins. */
export function toSeries<T extends DriverDated>(records: T[]): TimeSeries<T> {
  const grouped = new Map<number, { time: number; record: T }[]>();
  let last: number | null = null;
  for (const record of records) {
    const time = Date.parse(record.date);
    const list = grouped.get(record.driverNumber);
    if (list) list.push({ time, record });
    else grouped.set(record.driverNumber, [{ time, record }]);
    if (last === null || time > last) last = time;
  }
  const byDriver = new Map<number, DriverSeries<T>>();
  for (const [driverNumber, list] of grouped) {
    list.sort((a, b) => a.time - b.time);
    byDriver.set(driverNumber, {
      times: list.map((entry) => entry.time),
      records: list.map((entry) => entry.record),
    });
  }
  return { byDriver, last };
}

/** Each car's record at or before `t`, and the newest of them. `t = Infinity` gives the latest. */
export function latestAt<T extends DriverDated>(series: TimeSeries<T>, t: number): Latest<T> {
  const records: T[] = [];
  let newest: { date: string; time: number } | null = null;
  for (const { times, records: list } of series.byDriver.values()) {
    const index = lastAtOrBefore(times, t);
    if (index === -1) continue;
    records.push(list[index]);
    if (!newest || times[index] > newest.time) newest = { date: list[index].date, time: times[index] };
  }
  return { records, through: newest ? newest.date : null };
}

/** How many items of a date-sorted list fall at or before `t`. */
export function countUpTo(list: Dated[], t: number): number {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (Date.parse(list[middle].date) <= t) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The last item of a date-sorted list at or before `t`, or null. */
export function atOrBefore<T extends Dated>(list: T[], t: number): T | null {
  const count = countUpTo(list, t);
  return count > 0 ? list[count - 1] : null;
}

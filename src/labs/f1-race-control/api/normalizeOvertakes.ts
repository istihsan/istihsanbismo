import { instant, isRecord, positiveInt } from "./normalize.ts";

/** One OpenF1 overtake record. `position` is the overtaker's place after the exchange. */
export type Overtake = {
  time: number;
  overtaking: number;
  overtaken: number;
  position: number;
};

/** Drops incomplete rows. OpenF1 does not say whether the exchange was an on-track pass. */
export function toOvertakes(body: unknown[]): Overtake[] {
  const records: Overtake[] = [];
  for (const value of body) {
    if (!isRecord(value)) continue;
    const date = instant(value.date);
    const overtaking = positiveInt(value.overtaking_driver_number);
    const overtaken = positiveInt(value.overtaken_driver_number);
    const position = positiveInt(value.position);
    if (date === null || overtaking === null || overtaken === null || position === null) continue;
    if (overtaking === overtaken) continue;
    records.push({ time: Date.parse(date), overtaking, overtaken, position });
  }
  records.sort((a, b) => a.time - b.time);
  return records;
}

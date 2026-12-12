import type { PitStop, RaceControlMessage, Stint, WeatherObservation } from "./models.ts";
import { compact, finite, instant, isRecord, positiveInt, seconds, text } from "./normalize.ts";

function byDate(a: { date: string }, b: { date: string }): number {
  return Date.parse(a.date) - Date.parse(b.date);
}

function nonNegative(value: unknown): number | null {
  const number = finite(value);
  return number !== null && number >= 0 ? number : null;
}

function rainfall(value: unknown): boolean | null {
  if (value === 1 || value === true) return true;
  if (value === 0 || value === false) return false;
  return null;
}

function toRaceControlMessage(raw: unknown): RaceControlMessage | null {
  if (!isRecord(raw)) return null;
  const date = instant(raw.date);
  if (date === null) return null;
  return {
    date,
    category: text(raw.category),
    flag: text(raw.flag),
    scope: text(raw.scope),
    sector: positiveInt(raw.sector),
    driverNumber: positiveInt(raw.driver_number),
    lapNumber: positiveInt(raw.lap_number),
    qualifyingPhase: positiveInt(raw.qualifying_phase),
    message: text(raw.message),
  };
}

function toWeatherObservation(raw: unknown): WeatherObservation | null {
  if (!isRecord(raw)) return null;
  const date = instant(raw.date);
  if (date === null) return null;
  return {
    date,
    airTemperature: finite(raw.air_temperature),
    trackTemperature: finite(raw.track_temperature),
    humidity: nonNegative(raw.humidity),
    rainfall: rainfall(raw.rainfall),
    windSpeed: nonNegative(raw.wind_speed),
    windDirection: nonNegative(raw.wind_direction),
  };
}

function toStint(raw: unknown): Stint | null {
  if (!isRecord(raw)) return null;
  const driverNumber = positiveInt(raw.driver_number);
  const stintNumber = positiveInt(raw.stint_number);
  const lapStart = positiveInt(raw.lap_start);
  const lapEnd = positiveInt(raw.lap_end);
  if (driverNumber === null || stintNumber === null || lapStart === null || lapEnd === null) return null;
  const compound = text(raw.compound);
  return {
    driverNumber,
    stintNumber,
    lapStart,
    lapEnd,
    compound: compound === null ? null : compound.toUpperCase(),
    tyreAgeAtStart: nonNegative(raw.tyre_age_at_start),
  };
}

export function toStints(raw: unknown[]): Stint[] {
  return compact(raw, toStint).sort(
    (a, b) => a.driverNumber - b.driverNumber || a.stintNumber - b.stintNumber,
  );
}

function toPitStop(raw: unknown): PitStop | null {
  if (!isRecord(raw)) return null;
  const date = instant(raw.date);
  const driverNumber = positiveInt(raw.driver_number);
  if (date === null || driverNumber === null) return null;
  return {
    date,
    driverNumber,
    lapNumber: positiveInt(raw.lap_number),
    laneDuration: seconds(raw.lane_duration),
    stopDuration: seconds(raw.stop_duration),
  };
}

/** OpenF1 does not send these in time order. */
export function toRaceControl(raw: unknown[]): RaceControlMessage[] {
  return compact(raw, toRaceControlMessage).sort(byDate);
}

export function toWeather(raw: unknown[]): WeatherObservation[] {
  return compact(raw, toWeatherObservation).sort(byDate);
}

/** By lap, then by time; stops without a lap number go last. */
export function toPitStops(raw: unknown[]): PitStop[] {
  return compact(raw, toPitStop).sort((a, b) => {
    if (a.lapNumber !== b.lapNumber) {
      if (a.lapNumber === null) return 1;
      if (b.lapNumber === null) return -1;
      return a.lapNumber - b.lapNumber;
    }
    return byDate(a, b);
  });
}

import type { ReactNode } from "react";
import type { Session, WeatherObservation } from "../api/models.ts";
import { useWeather } from "../api/queries.ts";
import type { F1Copy } from "../i18n/index.ts";
import { formatClock, formatDecimal, zoneCaption } from "../lib/format.ts";
import { queryStatus } from "../lib/queryStatus.ts";
import { atOrBefore } from "../lib/timeIndex.ts";
import { useReplayTime } from "../replay/ReplayContext.ts";
import { Missing } from "./Missing.tsx";
import { Panel } from "./Panel.tsx";
import { QueryBoundary } from "./QueryBoundary.tsx";

type WeatherPanelProps = { session: Session; copy: F1Copy };

export function WeatherPanel({ session, copy }: WeatherPanelProps) {
  const { weather } = copy;
  const observations = useWeather(session.key);
  const hasObservations = observations.isSuccess && observations.data.length > 0;
  return (
    <Panel
      id="f1rc-weather"
      heading={weather.heading}
      status={queryStatus(observations, copy, (list) => weather.count(list.length))}
      statusError={observations.isError}
      index="05"
      className="f1rc-area-weather f1rc-panel--strip"
      footer={
        hasObservations ? (
          <p className="f1rc-panel__note">
            {copy.common.times(zoneCaption(copy.labels.localTime, session.gmtOffset))}
          </p>
        ) : null
      }
    >
      <QueryBoundary query={observations} copy={copy} rows={4}>
        {(list) =>
          list.length === 0 ? (
            <p className="f1rc-empty">{weather.empty}</p>
          ) : (
            <WeatherReadings observations={list} gmtOffset={session.gmtOffset} copy={copy} />
          )
        }
      </QueryBoundary>
    </Panel>
  );
}

type WeatherReadingsProps = {
  observations: WeatherObservation[];
  gmtOffset: string | null;
  copy: F1Copy;
};

/** The observation in force at replay time, or the newest one without a replay. */
function WeatherReadings({ observations, gmtOffset, copy }: WeatherReadingsProps) {
  const { weather, common, locale } = copy;
  const selected = atOrBefore(observations, useReplayTime());
  if (!selected) {
    const first = formatClock(locale, observations[0].date, gmtOffset) ?? common.noData;
    return <p className="f1rc-empty">{weather.noneYet(first)}</p>;
  }
  const time = formatClock(locale, selected.date, gmtOffset);

  const decimal = (value: number | null, digits: number, unit: string): ReactNode =>
    value === null ? <Missing label={common.noData} /> : `${formatDecimal(locale, value, digits)}${unit}`;

  // No-break spaces keep each value on one line with its unit.
  const readings: [string, ReactNode, ReactNode?][] = [
    [weather.air, decimal(selected.airTemperature, 1, "\u00a0°C")],
    [weather.track, decimal(selected.trackTemperature, 1, "\u00a0°C")],
    [weather.humidity, decimal(selected.humidity, 0, "%")],
    [
      weather.rainfall,
      selected.rainfall === null ? (
        <Missing label={common.noData} />
      ) : selected.rainfall ? (
        weather.rain
      ) : (
        weather.dry
      ),
    ],
    [
      weather.windSpeed,
      decimal(selected.windSpeed, 1, "\u00a0m/s"),
      selected.windSpeed === null
        ? null
        : `${formatDecimal(locale, selected.windSpeed * 3.6, 1)}\u00a0km/h`,
    ],
    [weather.windDirection, decimal(selected.windDirection, 0, "°")],
  ];

  return (
    <>
      <dl className="f1rc-readings">
        {readings.map(([label, value, secondary]) => (
          <div key={label} className="f1rc-reading">
            <dt>{label}</dt>
            <dd>
              {value}
              {secondary ? <span className="f1rc-reading__alt">{secondary}</span> : null}
            </dd>
          </div>
        ))}
      </dl>
      <p className="f1rc-weather__recorded">{time ? weather.recordedAt(time) : common.noData}</p>
    </>
  );
}

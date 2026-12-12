import type { CarSample } from "../../api/normalizeTelemetry.ts";
import type { F1Copy } from "../../i18n/index.ts";
import { formatClock, formatDecimal } from "../../lib/format.ts";
import { brakeKind, drsKind } from "../../lib/telemetry.ts";
import { Missing } from "../Missing.tsx";

type TelemetryReadoutProps = {
  title: string;
  sample: CarSample | null;
  locale: string;
  gmtOffset: string | null;
  noData: string;
  copy: F1Copy["telemetry"];
};

/** The sample at the cursor. A missing field stays blank rather than becoming zero. */
export function TelemetryReadout({ title, sample, locale, gmtOffset, noData, copy }: TelemetryReadoutProps) {
  const clock = sample ? formatClock(locale, sample.time, gmtOffset) : null;
  const brake = brakeKind(sample?.brake ?? null);
  const drs = drsKind(sample?.drs ?? null);
  const cell = (value: string | null) => value ?? <Missing label={noData} />;
  const drsLabel =
    drs === "off" ? copy.drsOff : drs === "eligible" ? copy.drsEligible : drs === "on" ? copy.drsOn : copy.drsUnknown;
  return (
    <dl className="f1rc-telemetry__meters">
      <div>
        <dt>{title}</dt>
        <dd>{clock ?? <Missing label={noData} />}</dd>
      </div>
      <div>
        <dt>{copy.speed}</dt>
        <dd>{sample?.speed == null ? cell(null) : `${formatDecimal(locale, sample.speed, 0)} ${copy.kmh}`}</dd>
      </div>
      <div>
        <dt>{copy.throttle}</dt>
        <dd>{sample?.throttle == null ? cell(null) : `${formatDecimal(locale, sample.throttle, 0)}%`}</dd>
      </div>
      <div>
        <dt>{copy.brake}</dt>
        <dd>{brake === "on" ? copy.brakeOn : brake === "off" ? copy.brakeOff : brake === "unknown" ? copy.brakeUnknown : cell(null)}</dd>
      </div>
      <div>
        <dt>{copy.rpm}</dt>
        <dd>{sample?.rpm == null ? cell(null) : formatDecimal(locale, Math.round(sample.rpm / 100) * 100, 0)}</dd>
      </div>
      <div>
        <dt>{copy.gear}</dt>
        <dd>{sample?.gear == null ? cell(null) : sample.gear === 0 ? copy.neutral : String(sample.gear)}</dd>
      </div>
      <div>
        <dt>{copy.drs}</dt>
        <dd>{drs === null || sample?.drs == null ? cell(null) : copy.drsValue(drsLabel, sample.drs)}</dd>
      </div>
    </dl>
  );
}

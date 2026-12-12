import type { Driver } from "../api/models.ts";

/** Team colours are validated when parsed; anything else gets the neutral swatch. */
export function Swatch({ colour }: { colour: string | null }) {
  return (
    <span
      className="f1rc-swatch"
      aria-hidden="true"
      style={{ backgroundColor: colour ?? "var(--f1-swatch-fallback)" }}
    />
  );
}

type DriverChipProps = {
  driver: Driver | undefined;
  /** How the car number reads: "24" in a table, "Car 24" in running text. */
  numberLabel: string;
};

/** Car number always; acronym and team colour when OpenF1's driver list has them. */
export function DriverChip({ driver, numberLabel }: DriverChipProps) {
  return (
    <span className="f1rc-chip">
      <Swatch colour={driver?.teamColour ?? null} />
      {driver?.acronym ? <span className="f1rc-driver__code">{driver.acronym}</span> : null}
      <span className="f1rc-chip__number">{numberLabel}</span>
    </span>
  );
}

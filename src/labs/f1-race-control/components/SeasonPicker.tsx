import type { CSSProperties } from "react";

type SeasonPickerProps = {
  seasons: number[];
  selected: number;
  onSelect: (season: number) => void;
};

export function SeasonPicker({ seasons, selected, onSelect }: SeasonPickerProps) {
  return (
    <ul className="f1rc-seasons">
      {seasons.map((season, index) => (
        <li key={season}>
          <button
            type="button"
            className="f1rc-season f1rc-season--in"
            style={{ "--f1-season-delay": `${index * 80}ms` } as CSSProperties}
            aria-pressed={season === selected}
            onClick={() => onSelect(season)}
          >
            {season}
          </button>
        </li>
      ))}
    </ul>
  );
}

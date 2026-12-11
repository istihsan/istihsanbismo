type SeasonPickerProps = {
  seasons: number[];
  selected: number;
  onSelect: (season: number) => void;
};

export function SeasonPicker({ seasons, selected, onSelect }: SeasonPickerProps) {
  return (
    <ul className="f1rc-seasons">
      {seasons.map((season) => (
        <li key={season}>
          <button
            type="button"
            className="f1rc-season"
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

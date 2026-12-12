import type { Driver, RaceControlMessage } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { carNumbersIn, categoriesIn, type FeedFilter } from "../lib/raceControl.ts";
import { DriverPicker } from "./menu/DriverPicker.tsx";
import { FilterPopover } from "./menu/FilterPopover.tsx";

type RaceControlFiltersProps = {
  messages: RaceControlMessage[];
  filter: FeedFilter;
  onChange: (filter: FeedFilter) => void;
  drivers: Map<number, Driver>;
  copy: F1Copy;
};

const CATEGORY_ID = "f1rc-feed-category";
const DRIVER_ID = "f1rc-feed-driver";
const DRIVER_HINT_ID = "f1rc-feed-driver-hint";

/** Category and driver filters. Counts come from messages already reached in the replay. */
export function RaceControlFilters({ messages, filter, onChange, drivers, copy }: RaceControlFiltersProps) {
  const { feed } = copy;
  const categories = categoriesIn(messages);
  const cars = carNumbersIn(messages);

  return (
    <div className="f1rc-filters">
      <div className="f1rc-field">
        <label htmlFor={CATEGORY_ID} className="f1rc-field__label">
          {feed.category}
        </label>
        <FilterPopover
          id={CATEGORY_ID}
          category={filter.category}
          categories={categories}
          onChange={(category) => onChange({ ...filter, category })}
          copy={copy}
        />
      </div>
      {cars.length > 0 ? (
        <div className="f1rc-field">
          <label htmlFor={DRIVER_ID} className="f1rc-field__label">
            {feed.driver}
          </label>
          <DriverPicker
            id={DRIVER_ID}
            describedBy={DRIVER_HINT_ID}
            cars={cars}
            drivers={drivers}
            car={filter.car}
            onChange={(car) => onChange({ ...filter, car })}
            copy={copy}
          />
          <p id={DRIVER_HINT_ID} className="f1rc-field__hint">
            {feed.driverHint}
          </p>
        </div>
      ) : null}
    </div>
  );
}

import type { F1Copy } from "../../i18n/index.ts";
import { type CategoryCount, labelFor } from "../../lib/raceControl.ts";
import { MenuShell } from "./MenuShell.tsx";

type FilterPopoverProps = {
  id: string;
  /** One category, or null for every message. The feed does not combine categories. */
  category: string | null;
  categories: CategoryCount[];
  onChange: (category: string | null) => void;
  copy: F1Copy;
};

/**
 * Category filter. Checking one category replaces the previous one, because the
 * feed stores a single category. Select all and Clear return to every message.
 */
export function FilterPopover({ id, category, categories, onChange, copy }: FilterPopoverProps) {
  const { feed } = copy;
  const rows = categories.length + 1;
  const label =
    category === null ? feed.allCategories : `${labelFor(feed.categories, category)}`;

  const choose = (index: number) => {
    if (index <= 0) onChange(null);
    else onChange(categories[index - 1]?.category ?? null);
  };

  return (
    <MenuShell
      id={id}
      className="f1rc-menu--filter"
      value={label}
      panelMinWidth={240}
      optionCount={rows}
      closeOnPick={false}
      descendants={false}
      onPick={choose}
    >
      {({ active, setActive, listId }) => (
        <div id={listId} role="group" aria-labelledby={id} className="f1rc-filter">
          <div className="f1rc-filter__bar">
            <button type="button" className="f1rc-text-button" data-menu-action onClick={() => onChange(null)}>
              {feed.selectAll}
            </button>
            <button
              type="button"
              className="f1rc-text-button"
              data-menu-action
              disabled={category === null}
              onClick={() => onChange(null)}
            >
              {feed.clear}
            </button>
          </div>
          <ul className="f1rc-menu__list">
            <li>
              <label
                className={`f1rc-filter__row${active === 0 ? " is-active" : ""}`}
                data-index={0}
                onMouseEnter={() => setActive(0)}
              >
                <input
                  type="checkbox"
                  checked={category === null}
                  onChange={() => onChange(null)}
                />
                <span className="f1rc-filter__box" aria-hidden="true" />
                <span className="f1rc-filter__name">{feed.allCategories}</span>
              </label>
            </li>
            {categories.map((item, index) => {
              const row = index + 1;
              const checked = category === item.category;
              return (
                <li key={item.category}>
                  <label
                    className={`f1rc-filter__row${active === row ? " is-active" : ""}`}
                    data-index={row}
                    onMouseEnter={() => setActive(row)}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onChange(checked ? null : item.category)}
                    />
                    <span className="f1rc-filter__box" aria-hidden="true" />
                    <span className="f1rc-filter__name">{labelFor(feed.categories, item.category)}</span>
                    <span className="f1rc-filter__count">{item.count}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </MenuShell>
  );
}

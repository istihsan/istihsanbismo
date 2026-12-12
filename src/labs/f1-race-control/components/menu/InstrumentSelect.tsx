import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { LayoutGroup, motion, MotionConfig } from "motion/react";

export type InstrumentOption = { value: string; label: string };

type InstrumentSelectProps = {
  id: string;
  value: string;
  options: InstrumentOption[];
  onChange: (value: string) => void;
  placeholder: string;
  labelledBy: string;
  /** When the row is wider than its box, wheel and drag scroll it sideways. */
  scrollX?: boolean;
  disabled?: boolean;
  className?: string;
  /**
   * The shared highlight follows layout. Turn it off inside a window that moves,
   * or the selected pill trails behind the rest of the bar.
   */
  layoutMark?: boolean;
};

/**
 * A horizontal row of choices for playback speed and jump-to-lap.
 * Arrows move between options. Enter, Space, or a click applies one.
 */
export function InstrumentSelect({
  id,
  value,
  options,
  onChange,
  placeholder,
  labelledBy,
  scrollX = false,
  disabled = false,
  className = "",
  layoutMark = true,
}: InstrumentSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.findIndex((option) => option.value === value);
  const tabIndexFor = selected >= 0 ? selected : 0;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !scrollX) return;
    const onWheel = (event: WheelEvent) => {
      const max = root.scrollWidth - root.clientWidth;
      if (max <= 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const atStart = root.scrollLeft <= 0 && event.deltaY < 0;
      const atEnd = root.scrollLeft >= max - 1 && event.deltaY > 0;
      if (atStart || atEnd) return;
      event.preventDefault();
      root.scrollLeft += event.deltaY;
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, [scrollX, options.length]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const pill = root?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!root || !pill) return;
    const left = pill.offsetLeft;
    const right = left + pill.offsetWidth;
    const visible = left >= root.scrollLeft && right <= root.scrollLeft + root.clientWidth;
    if (visible) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.scrollTo({ left: Math.max(0, left - 8), behavior: reduce ? "auto" : "smooth" });
  }, [value]);

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = options.length - 1;
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[index];
      if (option) onChange(option.value);
      return;
    } else {
      return;
    }
    event.preventDefault();
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-index="${next}"]`)?.focus();
  };

  if (options.length === 0) {
    return (
      <p id={id} className={`f1rc-pills f1rc-pills--empty ${className}`.trim()}>
        {placeholder}
      </p>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup id={id}>
        <div
          ref={rootRef}
          id={id}
          role="radiogroup"
          aria-labelledby={labelledBy}
          aria-disabled={disabled || undefined}
          className={`f1rc-pills ${className}`.trim()}
        >
          {options.map((option, index) => {
            const checked = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                data-index={index}
                aria-checked={checked}
                tabIndex={index === tabIndexFor ? 0 : -1}
                className="f1rc-pill"
                disabled={disabled}
                onKeyDown={(event) => move(event, index)}
                onClick={() => onChange(option.value)}
              >
                {checked ? (
                  layoutMark ? (
                    <motion.div layoutId={`${id}-mark`} className="f1rc-pill__mark" aria-hidden="true" />
                  ) : (
                    <div className="f1rc-pill__mark" aria-hidden="true" />
                  )
                ) : null}
                <span className="f1rc-pill__label">{option.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
}

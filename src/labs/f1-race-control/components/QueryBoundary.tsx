import type { UseQueryResult } from "@tanstack/react-query";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { F1Copy } from "../i18n/index.ts";
import { errorMessage, type RetryState, useRetry } from "../lib/queryStatus.ts";

type SkeletonShape = "bars" | "events" | "sessions";

/**
 * Reveals a swap by growing the panel. A short list becoming a full season is a
 * large distance, so the duration stretches with that distance and the ease
 * starts slowly instead of spending the motion in the first frames.
 */
export function Settle({ phase, children }: { phase: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const previous = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const content = el.firstElementChild;
    // A locked box reports its own height, so a shorter list would never ease down.
    const next = content instanceof HTMLElement ? content.scrollHeight : el.scrollHeight;
    const from = previous.current;
    previous.current = next;
    const distance = from === null ? 0 : Math.abs(from - next);
    if (from === null || distance < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A full calendar is a long travel. Keep that open close to linear so it does
    // not accelerate through the middle. Small swaps stay on a short ease.
    const large = distance > 280;
    const duration = large ? Math.min(1900, Math.round(800 + distance * 0.75)) : 640;
    const easing = large ? "linear" : "cubic-bezier(0.42, 0, 0.18, 1)";
    el.style.transition = "none";
    el.style.height = `${from}px`;
    el.style.overflow = "hidden";
    void el.offsetHeight;
    el.style.transition = `height ${duration}ms ${easing}`;
    el.style.height = `${next}px`;
    let settled = false;
    const done = (event: TransitionEvent) => {
      if (event.propertyName !== "height") return;
      settled = true;
      el.style.height = "";
      el.style.overflow = "";
      el.style.transition = "";
    };
    el.addEventListener("transitionend", done);
    return () => {
      el.removeEventListener("transitionend", done);
      if (settled) return;
      const current = el.getBoundingClientRect().height;
      el.style.transition = "none";
      el.style.height = `${current}px`;
      previous.current = current;
    };
  }, [phase]);
  return (
    <div ref={box} className="f1rc-settle-box">
      <div key={phase} className="f1rc-settle">
        {children}
      </div>
    </div>
  );
}

type QueryBoundaryProps<T> = {
  query: UseQueryResult<T>;
  copy: F1Copy;
  rows?: number;
  /** Explorer lists use a row skeleton. Other panels keep the plain bars. */
  shape?: SkeletonShape;
  children: (data: T) => ReactNode;
};

/** Skeleton while pending, recoverable error with Retry, then the data. */
export function QueryBoundary<T>({ query, copy, rows = 4, shape = "bars", children }: QueryBoundaryProps<T>) {
  const retry = useRetry(query);
  if (query.isSuccess) return <>{children(query.data)}</>;
  if (retry.failed) return <QueryError retry={retry} copy={copy} />;
  return <Skeleton rows={rows} shape={shape} />;
}

type QueryErrorProps = {
  retry: RetryState;
  copy: F1Copy;
  /** Announce assertively when no panel status readout reports the failure. */
  alert?: boolean;
};

export function QueryError({ retry, copy, alert = false }: QueryErrorProps) {
  return (
    <div className="f1rc-error">
      <p role={alert ? "alert" : undefined} className="f1rc-error__text">
        {errorMessage(retry.error, copy)}
      </p>
      <RetryButton retry={retry} copy={copy} className="f1rc-button" />
    </div>
  );
}

type RetryButtonProps = { retry: RetryState; copy: F1Copy; className: string };

/** aria-disabled rather than disabled, so focus stays on the button while the retry runs. */
export function RetryButton({ retry, copy, className }: RetryButtonProps) {
  return (
    <button
      type="button"
      className={className}
      aria-disabled={retry.retrying || undefined}
      onClick={(event) => retry.retry(event.currentTarget.closest("section"))}
    >
      {retry.retrying ? copy.states.retrying : copy.states.retry}
    </button>
  );
}

function boneDelay(index: number): CSSProperties {
  return { "--f1-bone-delay": `${index * 80}ms` } as CSSProperties;
}

export function Skeleton({ rows, shape = "bars" }: { rows: number; shape?: SkeletonShape }) {
  if (shape === "events") return <EventSkeleton rows={rows} />;
  if (shape === "sessions") return <SessionSkeleton rows={rows} />;
  return (
    <div className="f1rc-skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="f1rc-skeleton__row" />
      ))}
    </div>
  );
}

function EventSkeleton({ rows }: { rows: number }) {
  return (
    <ul className="f1rc-list f1rc-skeleton f1rc-skeleton--events" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} style={boneDelay(index)}>
          <div className="f1rc-row f1rc-event">
            <span className="f1rc-bone f1rc-bone--code" />
            <span className="f1rc-event__main">
              <span className="f1rc-bone f1rc-bone--name" />
              <span className="f1rc-bone f1rc-bone--meta" />
            </span>
            <span className="f1rc-event__aside">
              <span className="f1rc-bone f1rc-bone--date" />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SessionSkeleton({ rows }: { rows: number }) {
  return (
    <div className="f1rc-skeleton f1rc-skeleton--sessions" aria-hidden="true">
      <p className="f1rc-caption">
        <span className="f1rc-bone f1rc-bone--caption" />
      </p>
      <ul className="f1rc-list">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} style={boneDelay(index)}>
            <div className="f1rc-row f1rc-session">
              <span className="f1rc-bone f1rc-bone--name" />
              <span className="f1rc-session__time">
                <span className="f1rc-bone f1rc-bone--day" />
                <span className="f1rc-bone f1rc-bone--clock" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

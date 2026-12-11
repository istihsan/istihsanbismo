import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { F1Copy } from "../i18n/index.ts";
import { errorMessage, type RetryState, useRetry } from "../lib/queryStatus.ts";

type QueryBoundaryProps<T> = {
  query: UseQueryResult<T>;
  copy: F1Copy;
  rows?: number;
  children: (data: T) => ReactNode;
};

/** Skeleton while pending, recoverable error with Retry, then the data. */
export function QueryBoundary<T>({ query, copy, rows = 4, children }: QueryBoundaryProps<T>) {
  const retry = useRetry(query);
  if (query.isSuccess) return <>{children(query.data)}</>;
  if (retry.failed) return <QueryError retry={retry} copy={copy} />;
  return <Skeleton rows={rows} />;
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
      onClick={retry.retry}
    >
      {retry.retrying ? copy.states.retrying : copy.states.retry}
    </button>
  );
}

export function Skeleton({ rows }: { rows: number }) {
  return (
    <div className="f1rc-skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="f1rc-skeleton__row" />
      ))}
    </div>
  );
}

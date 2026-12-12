import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { OpenF1Error } from "../api/client.ts";
import type { F1Copy } from "../i18n/index.ts";

/** Kind-specific recovery copy. Anything that is not an OpenF1Error reads as unreadable data. */
export function errorMessage(error: unknown, copy: F1Copy): string {
  const { errors } = copy.states;
  if (!(error instanceof OpenF1Error)) return errors["invalid-response"];
  return error.kind === "http" ? errors.http(error.status) : errors[error.kind];
}

/** Short text readout for a panel header: loading, unavailable, or a count. */
export function queryStatus<T>(
  query: UseQueryResult<T>,
  copy: F1Copy,
  describe: (data: T) => string,
): string {
  if (query.isSuccess) return describe(query.data);
  if (query.isError) return copy.states.error;
  return query.fetchStatus === "fetching" ? copy.states.loading : "";
}

export type RetryState = {
  /** The query failed, or a manual retry of that failure is still running. */
  failed: boolean;
  error: unknown;
  retrying: boolean;
  /** `origin` is the panel the Retry button sits in; its heading takes focus after a success. */
  retry: (origin?: HTMLElement | null) => void;
};

type Attempt = { error: unknown; failedAt: number; origin: HTMLElement | null };

/**
 * Refetching a query that has no data resets it to pending and drops its error,
 * which would swap the focused Retry button for a skeleton. Remembering the
 * failure being retried keeps the message and the button until the attempt settles.
 * On success the button disappears, so focus moves to the panel heading instead of the page.
 */
export function useRetry<T>(query: UseQueryResult<T>): RetryState {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const retrying =
    attempt !== null &&
    query.isPending &&
    query.isFetching &&
    query.errorUpdatedAt === attempt.failedAt;

  useEffect(() => {
    if (!query.isSuccess || attempt === null) return;
    const active = document.activeElement;
    if (attempt.origin?.isConnected && (active === null || active === document.body)) {
      attempt.origin.querySelector<HTMLElement>("h2")?.focus();
    }
    setAttempt(null);
  }, [query.isSuccess, attempt]);

  function retry(origin: HTMLElement | null = null) {
    if (retrying) return;
    if (query.isError) setAttempt({ error: query.error, failedAt: query.errorUpdatedAt, origin });
    void query.refetch();
  }

  return {
    failed: query.isError || retrying,
    error: query.isError ? query.error : attempt?.error,
    retrying,
    retry,
  };
}

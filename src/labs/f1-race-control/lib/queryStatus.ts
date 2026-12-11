import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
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
  retry: () => void;
};

/**
 * Refetching a query that has no data resets it to pending and drops its error,
 * which would swap the focused Retry button for a skeleton. Remembering the
 * failure being retried keeps the message and the button until the attempt settles.
 */
export function useRetry<T>(query: UseQueryResult<T>): RetryState {
  const [attempt, setAttempt] = useState<{ error: unknown; failedAt: number } | null>(null);
  const retrying =
    attempt !== null &&
    query.isPending &&
    query.isFetching &&
    query.errorUpdatedAt === attempt.failedAt;

  function retry() {
    if (retrying) return;
    if (query.isError) setAttempt({ error: query.error, failedAt: query.errorUpdatedAt });
    void query.refetch();
  }

  return {
    failed: query.isError || retrying,
    error: query.isError ? query.error : attempt?.error,
    retrying,
    retry,
  };
}

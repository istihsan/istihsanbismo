import { QueryClient } from "@tanstack/react-query";
import { OpenF1Error } from "./api/client.ts";

const DAY = 24 * 60 * 60 * 1000;

/** Only transient failures repeat. Rate limits, restrictions and bad payloads do not. */
export function isRetryable(error: unknown): boolean {
  if (!(error instanceof OpenF1Error)) return false;
  if (error.kind === "network") return true;
  return error.kind === "http" && error.status !== null && error.status >= 500;
}

/** For heavy windows and other hosts: one repeat of a transient failure. */
export function retryOnce(failureCount: number, error: unknown): boolean {
  return isRetryable(error) && failureCount < 1;
}

/** Module scope, so the cache survives leaving and re-entering the lab. */
export const f1QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: DAY,
      gcTime: DAY,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      networkMode: "always",
      retry: (failureCount, error) => isRetryable(error) && failureCount < 2,
      retryDelay: (attempt) => Math.min(1500 * 2 ** attempt, 6000),
    },
  },
});

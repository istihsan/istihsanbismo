import { penalize, type Priority, requestSlot } from "./throttle.ts";

/** Read-only access to the public OpenF1 REST API. No key; CORS is open. */
const OPENF1_BASE_URL = "https://api.openf1.org/v1";

export type OpenF1Endpoint =
  | "meetings"
  | "sessions"
  | "drivers"
  | "position"
  | "intervals"
  | "session_result"
  | "laps"
  | "race_control"
  | "weather"
  | "pit"
  | "stints"
  | "location"
  | "overtakes"
  | "car_data";

export type OpenF1ErrorKind =
  | "rate-limited"
  | "restricted"
  | "network"
  | "http"
  | "invalid-response";

export class OpenF1Error extends Error {
  readonly kind: OpenF1ErrorKind;
  readonly status: number | null;

  constructor(kind: OpenF1ErrorKind, status: number | null = null) {
    super(status === null ? `OpenF1 ${kind}` : `OpenF1 ${kind} (${status})`);
    this.name = "OpenF1Error";
    this.kind = kind;
    this.status = status;
  }
}

const TIMEOUT_MS = 15_000;
const RATE_LIMIT_COOLDOWN_MS = 15_000;

type RequestOptions = {
  /** UTC milliseconds: records with from ≤ date < to. */
  window?: { from: number; to: number };
  priority?: Priority;
  /** Checked before the request starts; a false answer drops it unsent. */
  stillWanted?: () => boolean;
  timeoutMs?: number;
};

function isTimeout(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    // The timeout can also cut a body off mid-read; that is a network failure, not bad data.
    if (isTimeout(error)) throw new OpenF1Error("network");
    return undefined;
  }
}

/** A GET with a timeout. An unreadable body comes back undefined; no response at all is a network error. */
export async function fetchJson(
  url: string,
  timeoutMs: number = TIMEOUT_MS,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    // A timeout, and a 429 sent without CORS headers, also land here.
    throw new OpenF1Error("network");
  }
  return { ok: response.ok, status: response.status, body: await readJson(response) };
}

/** OpenF1 answers an empty result set with 404 and this exact detail. */
function isNoResults(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { detail?: unknown }).detail === "No results found."
  );
}

/** "2025-12-07T13:10:00": OpenF1 reads a time without a zone as UTC. */
function isoSeconds(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19);
}

/**
 * A timeout, but not TanStack's AbortSignal: TanStack shares one in-flight promise
 * per key, so a StrictMode remount reuses the request instead of cancelling and repeating it.
 * The timeout starts once the throttle grants the request its slot.
 */
export async function openF1Get(
  endpoint: OpenF1Endpoint,
  params: Record<string, number>,
  options: RequestOptions = {},
): Promise<unknown[]> {
  await requestSlot({ priority: options.priority, stillWanted: options.stillWanted });
  const query = new URLSearchParams(
    Object.entries(params).map(([name, value]) => [name, String(value)]),
  );
  // OpenF1 parses the comparison operator out of the raw key ("date>="). URLSearchParams
  // would encode it into the key ("date%3E%3D="), which OpenF1 answers with HTTP 500.
  const dateRange = options.window
    ? `&date>=${isoSeconds(options.window.from)}&date<${isoSeconds(options.window.to)}`
    : "";

  const { ok, status, body } = await fetchJson(
    `${OPENF1_BASE_URL}/${endpoint}?${query}${dateRange}`,
    options.timeoutMs ?? TIMEOUT_MS,
  );
  if (ok) {
    if (!Array.isArray(body)) throw new OpenF1Error("invalid-response", status);
    return body;
  }
  if (status === 404) {
    if (isNoResults(body)) return [];
    throw new OpenF1Error("http", 404);
  }
  if (status === 429) {
    penalize(RATE_LIMIT_COOLDOWN_MS);
    throw new OpenF1Error("rate-limited", 429);
  }
  if (status === 401 || status === 403) throw new OpenF1Error("restricted", status);
  throw new OpenF1Error("http", status);
}

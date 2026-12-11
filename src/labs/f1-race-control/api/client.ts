/** Read-only access to the public OpenF1 REST API. No key; CORS is open. */
export const OPENF1_BASE_URL = "https://api.openf1.org/v1";

export type OpenF1Endpoint = "meetings" | "sessions" | "drivers";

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

/** OpenF1 answers an empty result set with 404 and this exact detail. */
function isNoResults(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { detail?: unknown }).detail === "No results found."
  );
}

/**
 * A timeout, but not TanStack's AbortSignal: TanStack shares one in-flight promise
 * per key, so a StrictMode remount reuses the request instead of cancelling and repeating it.
 */
export async function openF1Get(
  endpoint: OpenF1Endpoint,
  params: Record<string, number>,
): Promise<unknown[]> {
  const query = new URLSearchParams(
    Object.entries(params).map(([name, value]) => [name, String(value)]),
  );

  let response: Response;
  try {
    response = await fetch(`${OPENF1_BASE_URL}/${endpoint}?${query}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // A timeout, and a 429 sent without CORS headers, also land here.
    throw new OpenF1Error("network");
  }

  if (response.ok) {
    const body = await readJson(response);
    if (!Array.isArray(body)) throw new OpenF1Error("invalid-response", response.status);
    return body;
  }
  if (response.status === 404) {
    if (isNoResults(await readJson(response))) return [];
    throw new OpenF1Error("http", 404);
  }
  if (response.status === 429) throw new OpenF1Error("rate-limited", 429);
  if (response.status === 401 || response.status === 403) {
    throw new OpenF1Error("restricted", response.status);
  }
  throw new OpenF1Error("http", response.status);
}

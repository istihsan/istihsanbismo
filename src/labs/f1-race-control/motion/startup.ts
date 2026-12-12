/** Sessions whose startup sequence already finished during this page load. */
const done = new Set<number>();
const pendingDelete = new Map<number, number>();

/** Same session, still in this document: a language change must not replay startup. */
export function startupPlayed(sessionKey: number): boolean {
  return done.has(sessionKey);
}

export function markStartupPlayed(sessionKey: number): void {
  const timer = pendingDelete.get(sessionKey);
  if (timer !== undefined) window.clearTimeout(timer);
  pendingDelete.delete(sessionKey);
  done.add(sessionKey);
}

/**
 * Forget the session if the visitor actually leaves. A language remount happens
 * immediately, so the mark survives that and a refresh still starts clean.
 */
export function releaseStartup(sessionKey: number): void {
  const timer = window.setTimeout(() => {
    done.delete(sessionKey);
    pendingDelete.delete(sessionKey);
  }, 8000);
  pendingDelete.set(sessionKey, timer);
}

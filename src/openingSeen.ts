/**
 * Consumed on animation end, Skip, or any non-cover route.
 * Module scope only: a full reload clears it, so the cover may open again.
 * Not sessionStorage, and not a store.
 */
let openingConsumed = false;

export function consumeOpening(): void {
  openingConsumed = true;
}

function motionBlocked(): boolean {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    window.matchMedia("print").matches ||
    window.matchMedia("(forced-colors: active)").matches
  );
}

/**
 * The cover's two-path entry choice, offered once per page load.
 * Consumed when the visitor reaches any non-cover route; same module-scope rule.
 */
let entryChoicePending = true;

export function entryChoiceIsPending(): boolean {
  return entryChoicePending;
}

export function consumeEntryChoice(): void {
  entryChoicePending = false;
}

/**
 * Whether any view (dossier or briefing) has mounted in this page load.
 * The first view leaves focus where the browser put it; later arrivals focus their heading.
 */
let viewShown = false;

export function viewShownThisLoad(): boolean {
  return viewShown;
}

export function markViewShown(): void {
  viewShown = true;
}

/** Direct inner routes consume the opening without playing it. */
export function openingShouldPlay(routeId: string): boolean {
  if (routeId !== "cover") {
    openingConsumed = true;
    return false;
  }
  if (motionBlocked() || openingConsumed) return false;
  return true;
}

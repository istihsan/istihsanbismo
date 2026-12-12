/**
 * OpenF1's free tier allows 3 requests a second and 30 a minute per client.
 * Every OpenF1 request waits here, with a margin under both limits.
 */
const SPACING_MS = 600;
const WINDOW_MS = 60_000;
const PER_WINDOW = 22;

export type Priority = "now" | "normal" | "prefetch";

const RANK: Record<Priority, number> = { now: 0, normal: 1, prefetch: 2 };

/** A queued request nobody needs any more; it never reaches the network. */
export class SupersededRequest extends Error {
  constructor() {
    super("OpenF1 request superseded");
    this.name = "SupersededRequest";
  }
}

export type ThrottleSnapshot = { queued: number; waitingForBudget: boolean; coolingDown: boolean };

type Ticket = {
  rank: number;
  sequence: number;
  stillWanted?: () => boolean;
  resolve: () => void;
  reject: (error: unknown) => void;
};

const queue: Ticket[] = [];
const started: number[] = [];
const listeners = new Set<() => void>();
let sequence = 0;
let cooldownUntil = 0;
let pumping = false;
let budgetWait = false;
let cooldownTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: ThrottleSnapshot = { queued: 0, waitingForBudget: false, coolingDown: false };

function publish(): void {
  const next: ThrottleSnapshot = {
    queued: queue.length,
    waitingForBudget: budgetWait,
    coolingDown: performance.now() < cooldownUntil,
  };
  if (
    next.queued === snapshot.queued &&
    next.waitingForBudget === snapshot.waitingForBudget &&
    next.coolingDown === snapshot.coolingDown
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Lowest rank first; first come, first served within a rank. */
function head(): Ticket {
  return queue.reduce((best, ticket) =>
    ticket.rank < best.rank || (ticket.rank === best.rank && ticket.sequence < best.sequence)
      ? ticket
      : best,
  );
}

function take(ticket: Ticket): void {
  queue.splice(queue.indexOf(ticket), 1);
}

/** One loop serves the queue; the head is read again after every wait, so urgent requests overtake. */
async function pump(): Promise<void> {
  if (pumping) return;
  pumping = true;
  while (queue.length > 0) {
    const ticket = head();
    if (ticket.stillWanted && !ticket.stillWanted()) {
      take(ticket);
      ticket.reject(new SupersededRequest());
      publish();
      continue;
    }
    const now = performance.now();
    while (started.length > 0 && now - started[0] >= WINDOW_MS) started.shift();
    const last = started.length > 0 ? started[started.length - 1] : -Infinity;
    const spacing = last + SPACING_MS - now;
    const budget = started.length >= PER_WINDOW ? started[0] + WINDOW_MS - now : 0;
    const wait = Math.max(spacing, budget, cooldownUntil - now);
    if (wait <= 0) {
      started.push(now);
      take(ticket);
      budgetWait = false;
      ticket.resolve();
      publish();
      continue;
    }
    budgetWait = budget > 0 && budget >= spacing;
    publish();
    await sleep(wait);
  }
  pumping = false;
  budgetWait = false;
  publish();
}

/** Resolves when the request may start, or rejects with SupersededRequest once it is unwanted. */
export function requestSlot(
  options: { priority?: Priority; stillWanted?: () => boolean } = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    queue.push({
      rank: RANK[options.priority ?? "normal"],
      sequence: sequence++,
      stillWanted: options.stillWanted,
      resolve,
      reject,
    });
    publish();
    void pump();
  });
}

/** After a 429, nothing starts until the cooldown ends. */
export function penalize(ms: number): void {
  cooldownUntil = Math.max(cooldownUntil, performance.now() + ms);
  publish();
  if (cooldownTimer !== null) clearTimeout(cooldownTimer);
  // A little late, so the snapshot never reads "cooling down" after the cooldown ended.
  cooldownTimer = setTimeout(() => {
    cooldownTimer = null;
    publish();
  }, cooldownUntil - performance.now() + 50);
}

export function getThrottleSnapshot(): ThrottleSnapshot {
  return snapshot;
}

/** Notifies only when the snapshot changes. */
export function subscribeThrottle(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

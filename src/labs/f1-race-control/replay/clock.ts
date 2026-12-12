/**
 * The replay clock: one per session workspace, outside React. Panels read it at most
 * four times a second; per-frame readers subscribe separately and never re-render React.
 */
export const SPEEDS = [0.5, 1, 2, 5, 10] as const;
export type ReplaySpeed = (typeof SPEEDS)[number];
const NOTIFY_MS = 250;
const MAX_FRAME_MS = 250;
export const SEEK_STEP_MS = 10_000;

type PauseReason = "user" | "hidden" | "end" | "error";

export type ReplayState = {
  /** UTC milliseconds. */
  start: number;
  end: number;
  time: number;
  /** What the user asked for; buffering can hold playback without clearing it. */
  playing: boolean;
  speed: ReplaySpeed;
  buffering: boolean;
  selected: number | null;
  locationUsable: boolean;
  pausedBy: PauseReason | null;
};

export type ReplayClock = {
  /** The same object until the next notification, as useSyncExternalStore requires. */
  getState(): ReplayState;
  /** The exact current time, for per-frame readers. */
  getTime(): number;
  subscribe(listener: () => void): () => void;
  subscribeFrame(listener: (time: number) => void): () => void;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(time: number): void;
  seekBy(deltaMs: number): void;
  setSpeed(speed: ReplaySpeed): void;
  setRange(start: number, end: number): void;
  setBuffering(on: boolean): void;
  setLocationUsable(on: boolean): void;
  select(driver: number | null): void;
  pauseFor(reason: "error"): void;
  /** Starts the page-visibility listener; the cleanup also stops any running frame loop. */
  attach(): () => void;
  /** False once the session workspace that owns the clock has unmounted. */
  isAttached(): boolean;
};

export function createReplayClock(start: number, end: number): ReplayClock {
  let draft: Omit<ReplayState, "time"> = {
    start,
    end,
    playing: false,
    speed: 1,
    buffering: false,
    selected: null,
    locationUsable: true,
    pausedBy: null,
  };
  let time = start;
  let state: ReplayState = { ...draft, time };
  let frame: number | null = null;
  let lastNow = 0;
  let lastNotify = -Infinity;
  let trailing: ReturnType<typeof setTimeout> | null = null;
  let attached = false;
  const listeners = new Set<() => void>();
  const frameListeners = new Set<(time: number) => void>();

  const clamp = (value: number) => Math.min(Math.max(value, draft.start), draft.end);

  function notify(): void {
    if (trailing !== null) clearTimeout(trailing);
    trailing = null;
    lastNotify = performance.now();
    state = { ...draft, time };
    for (const listener of listeners) listener();
  }

  /** At most every NOTIFY_MS, with a trailing call so the last change always lands. */
  function notifySoon(): void {
    const wait = lastNotify + NOTIFY_MS - performance.now();
    if (wait <= 0) notify();
    else if (trailing === null) trailing = setTimeout(notify, wait);
  }

  function update(patch: Partial<Omit<ReplayState, "time">>): void {
    draft = { ...draft, ...patch };
    notify();
  }

  function emitFrame(): void {
    for (const listener of frameListeners) listener(time);
  }

  function cancelFrame(): void {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function schedule(): void {
    if (frame !== null || !draft.playing || draft.buffering) return;
    lastNow = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function tick(now: number): void {
    frame = null;
    const elapsed = Math.min(Math.max(now - lastNow, 0), MAX_FRAME_MS);
    lastNow = now;
    time = Math.min(draft.end, time + elapsed * draft.speed);
    emitFrame();
    if (time >= draft.end) {
      update({ playing: false, pausedBy: "end" });
      return;
    }
    notifySoon();
    frame = requestAnimationFrame(tick);
  }

  function halt(reason: PauseReason): void {
    cancelFrame();
    if (draft.playing || draft.pausedBy !== reason) update({ playing: false, pausedBy: reason });
  }

  function play(): void {
    if (draft.playing || time >= draft.end) return;
    update({ playing: true, pausedBy: null });
    schedule();
  }

  function seek(target: number): void {
    time = clamp(target);
    emitFrame();
    if (draft.pausedBy === "end" && time < draft.end) update({ pausedBy: null });
    else notifySoon();
  }

  return {
    getState: () => state,
    getTime: () => time,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscribeFrame(listener) {
      frameListeners.add(listener);
      return () => {
        frameListeners.delete(listener);
      };
    },
    play,
    pause: () => halt("user"),
    toggle() {
      if (draft.playing) halt("user");
      else play();
    },
    seek,
    seekBy: (deltaMs) => seek(time + deltaMs),
    setSpeed(speed) {
      if (speed !== draft.speed) update({ speed });
    },
    setRange(nextStart, nextEnd) {
      if (nextStart === draft.start && nextEnd === draft.end) return;
      draft = { ...draft, start: nextStart, end: nextEnd };
      time = clamp(time);
      if (time >= draft.end) {
        cancelFrame();
        draft = { ...draft, playing: false, pausedBy: "end" };
      }
      emitFrame();
      notify();
    },
    setBuffering(on) {
      if (on === draft.buffering) return;
      update({ buffering: on });
      if (on) cancelFrame();
      else schedule();
    },
    setLocationUsable(on) {
      if (on !== draft.locationUsable) update({ locationUsable: on });
    },
    select(driver) {
      if (driver !== draft.selected) update({ selected: driver });
    },
    pauseFor: (reason) => halt(reason),
    attach() {
      const onVisibility = () => {
        if (document.hidden && draft.playing) halt("hidden");
      };
      document.addEventListener("visibilitychange", onVisibility);
      attached = true;
      schedule();
      return () => {
        attached = false;
        document.removeEventListener("visibilitychange", onVisibility);
        cancelFrame();
        if (trailing !== null) clearTimeout(trailing);
        trailing = null;
      };
    },
    isAttached: () => attached,
  };
}

import { createContext, useContext, useSyncExternalStore } from "react";
import { type LapIndex, lapAt } from "../lib/lapIndex.ts";
import type { ReplayClock, ReplayState } from "./clock.ts";

/** Null when the session has no replay range; panels then show the latest data. */
export const ReplayContext = createContext<ReplayClock | null>(null);

const noSubscription = () => () => {};
const noState = () => null;

export function useReplayClock(): ReplayClock | null {
  return useContext(ReplayContext);
}

/** Re-renders at most four times a second during playback, and on every discrete change. */
export function useReplayState(): ReplayState | null {
  const clock = useReplayClock();
  return useSyncExternalStore(
    clock ? clock.subscribe : noSubscription,
    clock ? clock.getState : noState,
  );
}

/** Replay time in UTC milliseconds; Infinity without a replay, which reads as the latest data. */
export function useReplayTime(): number {
  return useReplayState()?.time ?? Infinity;
}

export type ReplayView = ReplayState & { elapsed: number; lap: number | null };

/** State plus what derives from it: time since the start, and the session's lap at that time. */
export function useReplayView(lapIndex: LapIndex | null, raceLike: boolean): ReplayView | null {
  const state = useReplayState();
  if (!state) return null;
  return {
    ...state,
    elapsed: state.time - state.start,
    lap: lapIndex ? lapAt(lapIndex, state.time, state.selected, raceLike) : null,
  };
}

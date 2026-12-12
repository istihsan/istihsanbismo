/**
 * Timing notation stays locale-neutral, with dot decimals as on official timing screens.
 * Built from whole units of the last digit, so 80.99 prints 1:20.990, never 1:20.989.
 */
import type { TimingGap } from "../api/models.ts";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** "s.ddd", "m:ss.ddd" or "h:mm:ss.ddd". */
export function formatSeconds(value: number, decimals: number): string {
  const unit = 10 ** decimals;
  const total = Math.round(value * unit);
  const fraction = decimals > 0 ? `.${String(total % unit).padStart(decimals, "0")}` : "";
  const whole = Math.floor(total / unit);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(secs)}${fraction}`;
  if (minutes > 0) return `${minutes}:${pad(secs)}${fraction}`;
  return `${secs}${fraction}`;
}

/** Whole-second spans that always show minutes: 0:07, 35:12, 1:05:00. */
export function formatElapsed(value: number): string {
  const text = formatSeconds(Math.floor(value), 0);
  return value < 60 ? `0:${text.padStart(2, "0")}` : text;
}

/** Lap times and race totals: 1:20.472, 2:06:54.430. */
export function formatTime(value: number | null): string | null {
  return value === null ? null : formatSeconds(value, 3);
}

/** "+3:57.466" from seconds; lap notes such as "+2 LAPS" exactly as OpenF1 sent them. */
export function formatGap(value: TimingGap): string | null {
  if (typeof value === "string") return value;
  return value === null ? null : `+${formatSeconds(value, 3)}`;
}

/** Pit durations to tenths: OpenF1 mixes one- and three-decimal values, and padding would fake precision. */
export function formatPitTime(value: number | null): string | null {
  return value === null ? null : formatSeconds(value, 1);
}

import type { CarSample } from "../api/normalizeTelemetry.ts";
import { GAP_MS, type LapWindow } from "./telemetry.ts";

export const GUTTER_L = 48;
export const GUTTER_R = 10;

export type Plot = { width: number; height: number; top: number; bottom: number };

export function plotX(progress: number, plot: Plot): number {
  const span = plot.width - GUTTER_L - GUTTER_R;
  return GUTTER_L + Math.min(1, Math.max(0, progress)) * span;
}

export function plotY(value: number, min: number, max: number, plot: Plot): number {
  const span = max - min || 1;
  const inner = plot.height - plot.top - plot.bottom;
  return plot.top + (1 - (value - min) / span) * inner;
}

export function extent(values: number[]): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 };
  if (min === max) return { min: Math.max(0, min - 1), max: max + 1 };
  const pad = (max - min) * 0.08;
  return { min: Math.max(0, min - pad), max: max + pad };
}

function progressOf(time: number, window: LapWindow): number {
  const span = window.to - window.from;
  return span <= 0 ? 0 : (time - window.from) / span;
}

/** A continuous trace that breaks across a long gap instead of inventing the missing samples. */
export function linePath(
  samples: CarSample[],
  window: LapWindow,
  plot: Plot,
  read: (sample: CarSample) => number | null,
  min: number,
  max: number,
): string {
  const span = window.to - window.from;
  const maxDx = span <= 0 ? 1 : GAP_MS / span;
  let path = "";
  let previousProgress = -Infinity;
  let drawing = false;
  for (const sample of samples) {
    const value = read(sample);
    if (value === null) {
      drawing = false;
      continue;
    }
    const progress = progressOf(sample.time, window);
    const broken = !drawing || progress - previousProgress > maxDx;
    const x = plotX(progress, plot);
    const y = plotY(value, min, max, plot);
    path += `${broken ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    previousProgress = progress;
    drawing = true;
  }
  return path;
}

/** Gear holds its value until the next sample, and stops at a gap. */
export function stepPath(
  samples: CarSample[],
  window: LapWindow,
  plot: Plot,
  read: (sample: CarSample) => number | null,
  min: number,
  max: number,
): string {
  let path = "";
  for (let index = 0; index < samples.length; index += 1) {
    const value = read(samples[index]);
    if (value === null) continue;
    const start = samples[index].time;
    const next = samples[index + 1];
    const connected = next !== undefined && next.time - start <= GAP_MS && read(next) !== null;
    const end = connected && next ? next.time : Math.min(window.to, start + 280);
    const x0 = plotX(progressOf(start, window), plot);
    const x1 = plotX(progressOf(end, window), plot);
    const y = plotY(value, min, max, plot);
    path += `M${x0.toFixed(1)} ${y.toFixed(1)}H${x1.toFixed(1)}`;
  }
  return path;
}

export type Band = { x: number; width: number; key: string };

/** Discrete runs. A gap ends the run instead of painting the missing time. */
export function bands(
  samples: CarSample[],
  window: LapWindow,
  plot: Plot,
  keyOf: (sample: CarSample) => string | null,
): Band[] {
  const runs: Band[] = [];
  for (let index = 0; index < samples.length; index += 1) {
    const key = keyOf(samples[index]);
    if (key === null) continue;
    const start = samples[index].time;
    const next = samples[index + 1];
    const connected = next !== undefined && next.time - start <= GAP_MS && keyOf(next) === key;
    const end = connected && next ? next.time : Math.min(window.to, start + 280);
    const x = plotX(progressOf(start, window), plot);
    const width = Math.max(1, plotX(progressOf(end, window), plot) - x);
    const previous = runs[runs.length - 1];
    if (previous && previous.key === key && Math.abs(previous.x + previous.width - x) < 1.5) {
      previous.width += width;
    } else {
      runs.push({ x, width, key });
    }
  }
  return runs;
}

/** Desktop placement for the comparison window. Mobile uses the sheet instead. */

const STORAGE_KEY = "f1rc-telemetry-compare";
const MARGIN = 24;

export type Layout = "float" | "max" | "min";

export type StoredPlace = {
  x: number;
  y: number;
  maximized: boolean;
};

export function readPlace(): StoredPlace | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPlace>;
    if (typeof parsed.x !== "number" || !Number.isFinite(parsed.x)) return null;
    if (typeof parsed.y !== "number" || !Number.isFinite(parsed.y)) return null;
    return { x: parsed.x, y: parsed.y, maximized: parsed.maximized === true };
  } catch {
    return null;
  }
}

export function writePlace(place: StoredPlace): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(place));
  } catch {
    /* A private window can refuse storage. The open window still moves. */
  }
}

export function floatSize(vw: number, vh: number): { width: number; height: number } {
  return {
    width: Math.min(760, Math.max(280, vw * 0.9)),
    height: Math.min(560, Math.max(320, vh * 0.85)),
  };
}

export function defaultOrigin(vw: number, vh: number): { x: number; y: number } {
  const { width, height } = floatSize(vw, vh);
  return {
    x: Math.max(MARGIN, vw - width - MARGIN),
    y: Math.max(MARGIN, vh - height - MARGIN),
  };
}

/** Keep the whole window on screen, and at least the title bar when the viewport is shorter. */
export function clampBox(
  x: number,
  y: number,
  width: number,
  height: number,
  vw: number,
  vh: number,
): { x: number; y: number } {
  const maxX = Math.max(MARGIN, vw - width - MARGIN);
  const maxY = Math.max(MARGIN, vh - Math.min(height, vh - 48) - MARGIN);
  return {
    x: Math.min(Math.max(MARGIN, x), maxX),
    y: Math.min(Math.max(MARGIN, y), maxY),
  };
}

const TAB_WIDTH = 320;
const TAB_HEIGHT = 56;

/** Minimized comparison tab sits at the bottom-left, clear of the viewport edge. */
export function minOrigin(vw: number, vh: number): { x: number; y: number } {
  return clampBox(MARGIN, vh - TAB_HEIGHT - MARGIN, TAB_WIDTH, TAB_HEIGHT, vw, vh);
}

export function maxBox(vw: number, vh: number): { x: number; y: number; width: number; height: number } {
  return {
    x: MARGIN,
    y: MARGIN,
    width: Math.max(280, vw - MARGIN * 2),
    height: Math.max(240, vh - MARGIN * 2),
  };
}

export function sheetHeight(layout: Layout, vh: number): number {
  if (layout === "min") return 52;
  if (layout === "max") return Math.round(vh * 0.85);
  return Math.round(Math.min(vh * 0.58, 560));
}

export function nearestSheet(height: number, vh: number): Layout {
  const options: [Layout, number][] = [
    ["min", 52],
    ["float", sheetHeight("float", vh)],
    ["max", sheetHeight("max", vh)],
  ];
  return options.reduce((best, item) => (Math.abs(item[1] - height) < Math.abs(best[1] - height) ? item : best))[0];
}

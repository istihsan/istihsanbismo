/** Replay models: records kept over time, so panels can read any moment of the session. */

export type Lap = {
  driverNumber: number;
  lapNumber: number | null;
  /** UTC milliseconds. OpenF1 documents lap start times as approximate. */
  start: number | null;
  /** Seconds. */
  duration: number | null;
  pitOut: boolean;
  /** Sector times in seconds. OpenF1 may omit any of them. */
  sector1: number | null;
  sector2: number | null;
  sector3: number | null;
  /** km/h at the first and second intermediates, and at the speed trap. */
  speedI1: number | null;
  speedI2: number | null;
  speedTrap: number | null;
};

/** One car's records, oldest first, with their times in UTC milliseconds. */
export type DriverSeries<T> = { times: number[]; records: T[] };

export type TimeSeries<T> = {
  byDriver: Map<number, DriverSeries<T>>;
  /** The newest time in the series, UTC milliseconds. */
  last: number | null;
};

/** A point in the shared OpenF1 / MultiViewer frame: decimetres, y pointing up. */
export type TrackPoint = [x: number, y: number];

/** One car's samples within a window, oldest first, with unique times. */
export type LocationTrack = { times: Float64Array; x: Float32Array; y: Float32Array };

/** Car positions for `start ≤ t < end` (UTC milliseconds), by car number. */
export type LocationChunk = { start: number; end: number; tracks: Map<number, LocationTrack> };

/** One lap of one car, traced from its location samples. */
export type ReferenceTrace = { driverNumber: number; lapNumber: number; points: TrackPoint[] };

/** `angle` is the label direction in degrees, anticlockwise from +x in the data frame. */
export type CircuitCorner = { number: number; x: number; y: number; angle: number };

/** Only the MultiViewer fields the map uses. */
export type CircuitInfo = {
  outline: TrackPoint[];
  corners: CircuitCorner[];
  /** Degrees. */
  rotation: number | null;
  name: string | null;
};

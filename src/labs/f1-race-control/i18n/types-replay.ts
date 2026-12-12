export type ReplayCopy = {
  replay: {
    heading: string;
    play: string;
    pause: string;
    back: string;
    forward: string;
    toStart: string;
    toLatest: string;
    speed: string;
    /** "2×" from an already localized number. */
    speedOption: (label: string) => string;
    timeline: string;
    /** Spoken slider value; the lap part is left out when unknown. */
    valueText: (clock: string, elapsed: string, lap: number | null) => string;
    elapsed: string;
    start: string;
    end: string;
    lap: (lap: number, total: number | null) => string;
    buffering: string;
    pacing: string;
    rateLimited: string;
    unavailable: string;
    pausedHidden: string;
    ended: string;
    /** Leads the error message when the current window of car positions fails. */
    locationFailed: string;
    /** Jump select labels; also their visible prompt. */
    jumpLap: string;
    jumpEvent: string;
    jumpPit: string;
    /** First option of a jump select with nothing to offer. */
    jumpNone: string;
    /** Which laps the timeline's lap marks follow. */
    lapRefLeader: string;
    lapRefDriver: (code: string) => string;
    lapRefNone: string;
    /** Key for the timeline's marks. Shape plus word; colour is not the only cue. */
    railLaps: string;
    railEvents: string;
    railPits: string;
    railLoaded: string;
  };
  map: {
    heading: string;
    selected: string;
    clearSelection: string;
    positionUnavailable: string;
    noLocation: string;
    geometryLoading: string;
    geometryUnavailable: string;
    corner: (number: number) => string;
    markerLabel: (name: string, code: string, number: number, team: string) => string;
    /** Running position in the tooltip. */
    position: (position: number) => string;
    /** Cars drawn on top of each other, named in the tooltip. */
    overlapping: (codes: string) => string;
    mapLabel: string;
    keyboardHint: string;
    /** Rendered as `lead` + linked `name` + `positions`. */
    sourceMultiViewer: { lead: string; name: string; positions: string };
    sourceTrace: (car: number, lap: number) => string;
  };
};

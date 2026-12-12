/** First season the explorer offers; OpenF1 coverage starts here. */
export const FIRST_SEASON = 2023;

export type Selection = {
  season: number;
  meeting: number | null;
  session: number | null;
};

/** Current calendar year down to FIRST_SEASON, newest first. */
export function seasonRange(): number[] {
  const years: number[] = [];
  for (let year = Math.max(new Date().getFullYear(), FIRST_SEASON); year >= FIRST_SEASON; year--) {
    years.push(year);
  }
  return years;
}

export function parsePositiveInt(value: string | null | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

/** Unknown seasons fall back to the newest; meeting and session are checked against loaded data. */
export function readSelection(params: URLSearchParams): Selection {
  const seasons = seasonRange();
  const season = parsePositiveInt(params.get("season"));
  return {
    season: season !== null && seasons.includes(season) ? season : seasons[0],
    meeting: parsePositiveInt(params.get("meeting")),
    session: parsePositiveInt(params.get("session")),
  };
}

export function selectionSearch(selection: Partial<Selection>): URLSearchParams {
  const params = new URLSearchParams();
  if (selection.season != null) params.set("season", String(selection.season));
  if (selection.meeting != null) params.set("meeting", String(selection.meeting));
  if (selection.session != null) params.set("session", String(selection.session));
  return params;
}

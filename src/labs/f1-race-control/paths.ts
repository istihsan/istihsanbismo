import type { Language } from "../../language.ts";
import { f1Path } from "../../routes.ts";
import { type Selection, selectionSearch } from "./lib/params.ts";

export function explorerPath(language: Language, selection?: Partial<Selection>): string {
  const search = selection ? selectionSearch(selection).toString() : "";
  return search ? `${f1Path(language)}?${search}` : f1Path(language);
}

export function sessionPath(language: Language, sessionKey: number): string {
  return `${f1Path(language)}/session/${sessionKey}`;
}

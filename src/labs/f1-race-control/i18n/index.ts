import { useOutletContext } from "react-router-dom";
import type { Language } from "../../../language.ts";
import { en } from "./en.ts";
import { id } from "./id.ts";
import type { F1Copy } from "./types.ts";

export type { F1Copy } from "./types.ts";

export const f1Copy: Record<Language, F1Copy> = { en, id };

export type F1OutletContext = { language: Language; copy: F1Copy };

/** Language and copy, handed down by the F1 layout's Outlet. */
export function useF1Locale(): F1OutletContext {
  return useOutletContext<F1OutletContext>();
}

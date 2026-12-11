import type { F1Copy } from "../i18n/index.ts";
import { isUpcoming } from "../lib/format.ts";

type StatusTagProps = {
  cancelled: boolean;
  start: string | null;
  labels: F1Copy["labels"];
};

/** The word carries the state; colour only supports it. */
export function StatusTag({ cancelled, start, labels }: StatusTagProps) {
  if (cancelled) return <span className="f1rc-tag f1rc-tag--cancelled">{labels.cancelled}</span>;
  if (isUpcoming(start)) {
    return <span className="f1rc-tag f1rc-tag--upcoming">{labels.upcoming}</span>;
  }
  return null;
}

import type { ReactNode } from "react";
import type { BriefingGroup } from "../../content/index.ts";
import { ReSetText } from "../ReSetText.tsx";

type BriefingSectionProps = {
  id: string;
  no: string;
  heading: string;
  children: ReactNode;
};

export function BriefingSection({ id, no, heading, children }: BriefingSectionProps) {
  return (
    <section aria-labelledby={id} className="briefing__section">
      <h2 id={id} className="label briefing__heading">
        <span className="briefing__no">{no}</span>
        <ReSetText text={heading} />
      </h2>
      {children}
    </section>
  );
}

export function BriefingGroupList({ group }: { group: BriefingGroup }) {
  return (
    <div className="briefing-group">
      <ReSetText as="h3" text={group.heading} className="briefing-group__title" />
      {group.note ? (
        <ReSetText as="p" text={group.note} className="briefing-group__note" />
      ) : null}
      <ul className="briefing-group__items">
        {group.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

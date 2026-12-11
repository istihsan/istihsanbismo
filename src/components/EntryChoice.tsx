import { Link } from "react-router-dom";
import type { EntryOption, PageCopy } from "../content/index.ts";
import type { Language } from "../language.ts";
import { briefingPath, pathFor } from "../routes.ts";
import { Arrow } from "./Arrow.tsx";
import { PaperLink, type PaperToward } from "./PaperLink.tsx";
import { ReSetText } from "./ReSetText.tsx";

/** "held": pending but kept out of view while the opening overlay plays. */
export type EntryChoiceState = "off" | "held" | "shown";

type EntryChoiceProps = {
  copy: PageCopy;
  language: Language;
  held: boolean;
};

type EntryRow = {
  no: string;
  to: string;
  option: EntryOption;
  modifier: string;
  /** Set when the link leaves the folder; the dossier option stays a sheet turn. */
  toward?: PaperToward;
};

export function EntryChoice({ copy, language, held }: EntryChoiceProps) {
  const { entry } = copy.briefing;
  const rows: EntryRow[] = [
    {
      no: "01",
      to: briefingPath(language),
      option: entry.briefing,
      modifier: "entry-choice__item--brief",
      toward: "paper",
    },
    {
      no: "02",
      to: pathFor(language, "work"),
      option: entry.dossier,
      modifier: "",
    },
  ];

  return (
    <section
      aria-labelledby="entry-choice-heading"
      className={held ? "entry-choice entry-choice--held" : "entry-choice"}
    >
      <ReSetText
        as="h2"
        id="entry-choice-heading"
        text={entry.heading}
        className="entry-choice__heading"
      />
      <ReSetText as="p" text={entry.intro} className="entry-choice__intro" />
      <ol className="entry-choice__list">
        {rows.map(({ no, to, option, modifier, toward }) => (
          <li key={no} className={`entry-choice__item ${modifier}`}>
            <span className="entry-choice__no" aria-hidden="true">
              {no}
            </span>
            <ReSetText as="h3" text={option.title} className="entry-choice__title" />
            {option.time ? (
              <ReSetText as="p" text={option.time} className="entry-choice__time" />
            ) : null}
            <ReSetText as="p" text={option.body} className="entry-choice__body" />
            {toward ? (
              <PaperLink to={to} toward={toward} className="entry-choice__action">
                <ReSetText text={option.action} />
                <Arrow />
              </PaperLink>
            ) : (
              <Link to={to} className="entry-choice__action">
                <ReSetText text={option.action} />
                <Arrow />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

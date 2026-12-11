import type { PageCopy } from "../../content/index.ts";
import type { Language } from "../../language.ts";
import { pathFor } from "../../routes.ts";
import { Arrow } from "../Arrow.tsx";
import { PaperLink } from "../PaperLink.tsx";
import { ReSetText } from "../ReSetText.tsx";
import { BriefingSection } from "./BriefingSection.tsx";

type BriefingProjectsProps = {
  copy: PageCopy;
  language: Language;
};

type ProjectRow = {
  to: string;
  title: string;
  status: string;
  description: string;
  role?: string;
  stack?: string;
};

export function BriefingProjects({ copy, language }: BriefingProjectsProps) {
  const { work } = copy;
  const { projects } = copy.briefing;
  const rows: ProjectRow[] = [
    {
      to: pathFor(language, "transjakarta"),
      title: work.transjakarta.title,
      status: work.transjakarta.note,
      description: projects.transjakarta.description,
      role: projects.transjakarta.role,
      stack: work.transjakarta.stack,
    },
    {
      to: pathFor(language, "mern-website"),
      title: work.mern.title,
      status: work.mern.note,
      description: projects.mern.description,
      stack: work.mern.stack,
    },
    {
      to: pathFor(language, "tycoon-game"),
      title: work.tycoon.title,
      status: work.tycoon.stamp,
      description: work.tycoon.description,
    },
  ];

  return (
    <BriefingSection id="briefing-projects" no="04" heading={projects.heading}>
      <ol>
        {rows.map((row) => (
          <li key={row.to} className="briefing-project">
            <div className="briefing-project__head">
              <h3 className="briefing-project__title">
                <PaperLink to={row.to} toward="folder" className="briefing-project__link">
                  <ReSetText text={row.title} />
                  <Arrow className="briefing-project__mark" />
                </PaperLink>
              </h3>
              <ReSetText text={row.status} className="briefing-project__status" />
            </div>
            <ReSetText as="p" text={row.description} className="briefing-project__desc" />
            {row.role || row.stack ? (
              <dl className="briefing-project__meta">
                {row.role ? (
                  <div>
                    <ReSetText as="dt" text={projects.roleLabel} className="label" />
                    <ReSetText as="dd" text={row.role} />
                  </div>
                ) : null}
                {row.stack ? (
                  <div>
                    <ReSetText as="dt" text={projects.stackLabel} className="label" />
                    <ReSetText as="dd" text={row.stack} />
                  </div>
                ) : null}
              </dl>
            ) : null}
          </li>
        ))}
      </ol>
    </BriefingSection>
  );
}

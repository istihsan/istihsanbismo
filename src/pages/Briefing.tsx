import { Arrow } from "../components/Arrow.tsx";
import { BriefingAchievement } from "../components/briefing/BriefingAchievement.tsx";
import { BriefingContact } from "../components/briefing/BriefingContact.tsx";
import { BriefingProjects } from "../components/briefing/BriefingProjects.tsx";
import {
  BriefingGroupList,
  BriefingSection,
} from "../components/briefing/BriefingSection.tsx";
import { FactList } from "../components/FactList.tsx";
import { PaperLink } from "../components/PaperLink.tsx";
import type { PageCopy } from "../content/index.ts";
import type { Language } from "../language.ts";
import { pathFor } from "../routes.ts";

type BriefingProps = {
  copy: PageCopy;
  language: Language;
};

export function Briefing({ copy, language }: BriefingProps) {
  const { briefing, experience, education, dossier } = copy;
  const studies = education.items
    .slice(0, 2)
    .map((item) => `${item.title}, ${item.body}`)
    .join(" · ");
  const snapshot = [
    {
      label: briefing.snapshot.roleLabel,
      value: `${experience.role}, ${experience.org} · ${experience.dates}`,
    },
    { label: briefing.snapshot.educationLabel, value: studies },
    { label: briefing.snapshot.focusLabel, value: briefing.snapshot.focus },
    { label: briefing.snapshot.ecosystemLabel, value: briefing.snapshot.ecosystem },
  ];

  return (
    <article className="briefing" aria-labelledby="briefing-title">
      <header className="briefing__masthead">
        <p className="briefing__docline">
          <span>
            {dossier.label} · {dossier.fileId}
          </span>
          <span className="briefing__classification">{briefing.classification}</span>
        </p>
        <h1 id="briefing-title" tabIndex={-1} className="briefing__title">
          {briefing.title}
        </h1>
        <p className="briefing__subtitle">{briefing.subtitle}</p>
      </header>

      <BriefingSection id="briefing-identity" no="01" heading={briefing.identity.heading}>
        <p className="briefing__name">{copy.name}</p>
        <p className="briefing__role">
          {copy.title}
          <span aria-hidden="true"> · </span>
          {briefing.identity.employer}
        </p>
        <p className="prose">{briefing.identity.summary}</p>
      </BriefingSection>

      <BriefingSection id="briefing-snapshot" no="02" heading={briefing.snapshot.heading}>
        <FactList facts={snapshot} className="briefing__facts" />
      </BriefingSection>

      <BriefingAchievement copy={copy} />

      <BriefingProjects copy={copy} language={language} />

      <BriefingSection id="briefing-strengths" no="05" heading={briefing.strengths.heading}>
        <div className="briefing__strengths">
          {briefing.strengths.groups.map((group) => (
            <BriefingGroupList key={group.heading} group={group} />
          ))}
        </div>
      </BriefingSection>

      <BriefingContact copy={copy} language={language} />

      <section aria-labelledby="briefing-closing" className="briefing-closing">
        <h2 id="briefing-closing" className="briefing-closing__heading">
          {briefing.closing.heading}
        </h2>
        <p className="prose briefing-closing__body">{briefing.closing.body}</p>
        <PaperLink
          to={pathFor(language, "work")}
          toward="folder"
          className="briefing-closing__link"
        >
          <span>{briefing.closing.action}</span>
          <Arrow />
        </PaperLink>
      </section>
    </article>
  );
}

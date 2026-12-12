import { CONTACT, type PageCopy } from "../../content/index.ts";
import type { Language } from "../../language.ts";
import { pathFor } from "../../routes.ts";
import { Arrow } from "../Arrow.tsx";
import { PaperLink } from "../PaperLink.tsx";
import { ReSetText } from "../ReSetText.tsx";
import { BriefingSection } from "./BriefingSection.tsx";

type BriefingContactProps = {
  copy: PageCopy;
  language: Language;
};

export function BriefingContact({ copy, language }: BriefingContactProps) {
  const { contact } = copy.briefing;

  return (
    <BriefingSection id="briefing-contact" no="06" heading={contact.heading}>
      <ReSetText as="p" text={contact.body} className="prose" />
      <div className="briefing-contact__actions">
        <a href={`mailto:${CONTACT.email}`} className="briefing-contact__primary">
          <ReSetText text={contact.emailAction} />
          <Arrow />
        </a>
        <dl className="briefing-contact__channels">
          <div>
            <ReSetText as="dt" text={copy.contact.emailLabel} className="label" />
            <dd className="briefing-contact__value">{CONTACT.email}</dd>
          </div>
          <div>
            <ReSetText as="dt" text={copy.contact.linkedInLabel} className="label" />
            <dd>
              <a href={CONTACT.linkedInUrl} className="briefing__link">
                {CONTACT.linkedInDisplay}
              </a>
            </dd>
          </div>
        </dl>
      </div>
      <PaperLink
        to={pathFor(language, "contact")}
        toward="folder"
        className="briefing__link briefing-contact__sheet"
      >
        <ReSetText text={contact.sheetLink} />
      </PaperLink>
    </BriefingSection>
  );
}

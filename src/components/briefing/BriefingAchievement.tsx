import type { PageCopy } from "../../content/index.ts";
import { ReSetText } from "../ReSetText.tsx";
import { BriefingGroupList, BriefingSection } from "./BriefingSection.tsx";

type BriefingAchievementProps = {
  copy: PageCopy;
};

export function BriefingAchievement({ copy }: BriefingAchievementProps) {
  const { achievement } = copy.briefing;

  return (
    <BriefingSection id="briefing-achievement" no="03" heading={achievement.heading}>
      <ReSetText as="p" text={copy.work.transjakarta.title} className="briefing__lead-title" />
      <ReSetText as="p" text={achievement.lead} className="prose briefing__lead" />
      <div className="briefing__triad">
        <BriefingGroupList group={achievement.responsibilities} />
        <BriefingGroupList group={achievement.capabilities} />
        <BriefingGroupList group={achievement.context} />
      </div>
    </BriefingSection>
  );
}

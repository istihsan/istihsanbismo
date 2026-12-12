import type { Meeting, Session } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { isUpcoming } from "../lib/format.ts";
import { Panel } from "./Panel.tsx";
import { ReplayWorkspace } from "./ReplayWorkspace.tsx";

type SessionWorkspaceProps = {
  session: Session;
  meeting: Meeting | null;
  meetingPending: boolean;
  copy: F1Copy;
};

/**
 * Render with `key={session.key}`: the replay clock, view and filters start fresh
 * for each session. Each panel owns its queries, so one failing never blanks another.
 */
export function SessionWorkspace({ session, meeting, meetingPending, copy }: SessionWorkspaceProps) {
  // Cancelled and future sessions have no records yet, so nothing is requested.
  if (session.cancelled || isUpcoming(session.start)) {
    return (
      <Panel id="f1rc-data" heading={copy.workspace.dataHeading}>
        <p className="f1rc-note">
          {session.cancelled ? copy.workspace.cancelled : copy.workspace.upcoming}
        </p>
      </Panel>
    );
  }

  return (
    <ReplayWorkspace
      session={session}
      meeting={meeting}
      meetingPending={meetingPending}
      copy={copy}
    />
  );
}

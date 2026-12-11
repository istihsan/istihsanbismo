import { Link } from "react-router-dom";
import { Arrow } from "../../../components/Arrow.tsx";
import type { Language } from "../../../language.ts";
import type { Meeting, Session } from "../api/models.ts";
import type { F1Copy } from "../i18n/index.ts";
import { sessionPath } from "../paths.ts";

type OpenSessionBarProps = {
  language: Language;
  copy: F1Copy;
  meeting: Meeting | null;
  session: Session | null;
};

const HINT_ID = "f1rc-open-hint";

export function OpenSessionBar({ language, copy, meeting, session }: OpenSessionBarProps) {
  if (!session) {
    return (
      <div className="f1rc-open">
        <p id={HINT_ID} className="f1rc-open__hint">
          {copy.explorer.openHint}
        </p>
        <button
          type="button"
          className="f1rc-button f1rc-button--primary"
          disabled
          aria-describedby={HINT_ID}
        >
          {copy.explorer.open}
        </button>
      </div>
    );
  }

  return (
    <div className="f1rc-open">
      <p className="f1rc-open__summary">
        <span className="f1rc-open__session">{session.name}</span>
        {meeting ? <span className="f1rc-open__event">{meeting.name}</span> : null}
      </p>
      <Link to={sessionPath(language, session.key)} className="f1rc-button f1rc-button--primary">
        {copy.explorer.open}
        <Arrow />
      </Link>
    </div>
  );
}

import { Link } from "react-router-dom";
import { useF1Locale } from "../i18n/index.ts";
import { useDocumentTitle } from "../lib/useDocumentTitle.ts";
import { explorerPath } from "../paths.ts";

export function NotFoundPage() {
  const { language, copy } = useF1Locale();
  const { notFound } = copy;

  useDocumentTitle(`${notFound.title} — ${copy.product}`);

  return (
    <div className="f1rc-page">
      <header className="f1rc-head">
        <h1 tabIndex={-1} className="f1rc-title">
          {notFound.title}
        </h1>
        <p className="f1rc-lede">{notFound.body}</p>
      </header>
      <Link to={explorerPath(language)} className="f1rc-button">
        {notFound.action}
      </Link>
    </div>
  );
}

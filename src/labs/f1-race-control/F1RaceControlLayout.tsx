import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Arrow } from "../../components/Arrow.tsx";
import { LanguageSwitch } from "../../components/LanguageSwitch.tsx";
import { applyDocumentLanguage, type Language, writeStoredLanguage } from "../../language.ts";
import { pathFor, swapLanguage } from "../../routes.ts";
import { f1Copy, type F1OutletContext } from "./i18n/index.ts";
import { useViewArrival } from "./lib/useViewArrival.ts";
import { explorerPath } from "./paths.ts";

const OPENF1_SITE = "https://openf1.org/";

export function F1RaceControlLayout({ language }: { language: Language }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const copy = f1Copy[language];
  const context: F1OutletContext = { language, copy };

  useViewArrival();

  function onSelectLanguage(next: Language) {
    if (next === language) return;
    writeStoredLanguage(next);
    applyDocumentLanguage(next);
    navigate(swapLanguage(pathname, next) + search);
  }

  return (
    <div className="f1rc font-sans antialiased">
      <header className="f1rc-bar">
        <div className="f1rc-bar__inner">
          <Link to={explorerPath(language)} className="f1rc-brand">
            <span className="f1rc-brand__name">{copy.product}</span>
            <span className="f1rc-brand__tag">{copy.historicalData}</span>
          </Link>
          <div className="f1rc-bar__tools">
            <Link to={pathFor(language, "work")} className="f1rc-back">
              <Arrow direction="left" />
              {copy.backToPortfolio}
            </Link>
            <LanguageSwitch inline language={language} onSelect={onSelectLanguage} />
          </div>
        </div>
      </header>

      <main className="f1rc-main">
        <Outlet context={context} />
      </main>

      <footer className="f1rc-foot">
        <div className="f1rc-foot__inner">
          <p>
            {copy.footer.prefix}{" "}
            <a href={OPENF1_SITE} target="_blank" rel="noopener noreferrer">
              {copy.footer.source}
            </a>
            .
          </p>
          <p>{copy.footer.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}

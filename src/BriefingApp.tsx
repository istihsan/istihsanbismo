import { useEffect, useLayoutEffect, useRef } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
} from "react-router-dom";
import { DossierApp } from "./App.tsx";
import { LanguageSwitch } from "./components/LanguageSwitch.tsx";
import { pageCopy } from "./content/index.ts";
import { applyDocumentLanguage, type Language, writeStoredLanguage } from "./language.ts";
import { consumeEntryChoice, consumeOpening, markViewShown } from "./openingSeen.ts";
import { Briefing } from "./pages/Briefing.tsx";
import { briefingPath, isLanguage, swapLanguage } from "./routes.ts";

/** Window scroll per history entry, so Back lands where the reader left. Memory only. */
const scrollByEntry = new Map<string, number>();

/** /:lang/briefing: one paper on the desk, outside the folder and its sheet turns. */
export function BriefingApp() {
  const { lang = "" } = useParams();
  const { pathname } = useLocation();
  if (!isLanguage(lang)) return <DossierApp />;
  if (pathname !== briefingPath(lang)) {
    return <Navigate to={briefingPath(lang)} replace />;
  }
  return <BriefingPaper language={lang} />;
}

function BriefingPaper({ language }: { language: Language }) {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const arrival = useRef({ key, pop: navigationType === "POP" });
  const copy = pageCopy[language];

  useLayoutEffect(() => {
    consumeOpening();
    consumeEntryChoice();
    markViewShown();
  }, []);

  useLayoutEffect(() => {
    writeStoredLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  useEffect(() => {
    document.title = `${copy.briefing.title} — ${copy.name}`;
  }, [copy.briefing.title, copy.name]);

  // Mount only: a language swap keeps the reader's place on the same paper.
  useLayoutEffect(() => {
    const { key: entry, pop } = arrival.current;
    window.scrollTo({ top: (pop && scrollByEntry.get(entry)) || 0, behavior: "instant" });
    if (!pop) document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    return () => window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  // Layout cleanup runs before the next document can clamp the window scroll.
  useLayoutEffect(() => {
    const save = () => scrollByEntry.set(key, window.scrollY);
    save();
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [key]);

  function onSelectLanguage(next: Language) {
    if (next === language) return;
    writeStoredLanguage(next);
    applyDocumentLanguage(next);
    navigate(swapLanguage(pathname, next));
  }

  return (
    <div className="briefing-desk font-sans font-normal antialiased">
      <header className="briefing-desk__bar on-dark">
        <LanguageSwitch inline language={language} onSelect={onSelectLanguage} />
      </header>
      <main className="briefing-paper on-paper">
        <Briefing copy={copy} language={language} />
      </main>
    </div>
  );
}

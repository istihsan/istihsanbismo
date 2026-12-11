import { QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect } from "react";
import { Route, Routes, useParams } from "react-router-dom";
import { DossierApp } from "../../App.tsx";
import { applyDocumentLanguage, type Language, writeStoredLanguage } from "../../language.ts";
import { consumeEntryChoice, consumeOpening, markViewShown } from "../../openingSeen.ts";
import { isLanguage } from "../../routes.ts";
import { F1RaceControlLayout } from "./F1RaceControlLayout.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { ExplorerPage } from "./pages/ExplorerPage.tsx";
import { SessionPage } from "./pages/SessionPage.tsx";
import { f1QueryClient } from "./queryClient.ts";
import "./styles/f1.css";

/** /:lang/labs/f1-race-control/*: a standalone lab, outside the folder and its sheets. */
export function F1RaceControlApp() {
  const { lang = "" } = useParams();
  if (!isLanguage(lang)) return <DossierApp />;
  return <F1RaceControl language={lang} />;
}

function F1RaceControl({ language }: { language: Language }) {
  useLayoutEffect(() => {
    consumeOpening();
    consumeEntryChoice();
    markViewShown();
  }, []);

  useLayoutEffect(() => {
    writeStoredLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  return (
    <QueryClientProvider client={f1QueryClient}>
      <Routes>
        <Route element={<F1RaceControlLayout language={language} />}>
          <Route index element={<ExplorerPage />} />
          <Route path="session/:sessionKey" element={<SessionPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </QueryClientProvider>
  );
}

export default F1RaceControlApp;

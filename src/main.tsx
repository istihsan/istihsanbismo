import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DossierApp } from "./App.tsx";
import { BriefingApp } from "./BriefingApp.tsx";
import { LazyRouteBoundary } from "./LazyRouteBoundary.tsx";
import { BRIEFING_SEGMENT, F1_SEGMENT } from "./routes.ts";
import "./index.css";
import "./scrollFade.ts";

const F1RaceControlApp = lazy(() => import("./labs/f1-race-control/F1RaceControlApp.tsx"));

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DossierApp />} />
        <Route path={`/:lang/${BRIEFING_SEGMENT}`} element={<BriefingApp />} />
        <Route
          path={`/:lang/${F1_SEGMENT}/*`}
          element={
            <LazyRouteBoundary>
              <Suspense fallback={null}>
                <F1RaceControlApp />
              </Suspense>
            </LazyRouteBoundary>
          }
        />
        <Route path="/:lang/*" element={<DossierApp />} />
        <Route path="*" element={<DossierApp />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

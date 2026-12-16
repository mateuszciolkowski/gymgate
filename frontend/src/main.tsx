import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// Self-hosted fonts (replaces Google Fonts CDN <link> in index.html)
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow/800.css";
import "@fontsource/barlow/900.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/barlow-condensed/900.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/400-italic.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
// Crazy themes' display fonts (ADR 032): one weight each, Latin and Latin Extended only.
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource/chakra-petch/latin-ext-700.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-ext-600.css";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/big-shoulders-display/latin-ext-900";
import "@fontsource/inter-tight/latin-800.css";
import "@fontsource/inter-tight/latin-ext-800.css";

import "./index.css";
// Crazy-theme skins: after index.css so their theme-scoped rules win over the base looks.
import "./styles/skins/grafit.css";
import "./styles/skins/bursztyn.css";
import "./styles/skins/lupek.css";
import "./styles/skins/zeszyt.css";
import "./styles/skins/beton.css";
import "./styles/skins/kontrast.css";
import "./styles/skins/granat.css";
import "./styles/skins/szwajcar.css";
import "./styles/skins/talerze.css";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/app/ErrorBoundary";
import { AuthProvider } from "./contexts/AuthContext";
import { DataProvider } from "./contexts/data";
import { showLegalPageInsteadOfApp } from "./utils/legalBoot";
import { initPwaUpdates } from "./utils/pwaUpdate";
import { requestPersistentStorage } from "./utils/localStore";

async function boot() {
  // Before anything else: a stale service worker may hand us the SPA shell for a legal page (#156).
  if (await showLegalPageInsteadOfApp()) return;

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          <DataProvider>
            <App />
          </DataProvider>
        </AuthProvider>
      </ErrorBoundary>
    </StrictMode>,
  );

  initPwaUpdates();
  void requestPersistentStorage();
}

void boot();

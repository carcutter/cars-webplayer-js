import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Bundled, not from Google Fonts: no reader's IP sent to a third party
import "@fontsource-variable/inter";

import App from "./App.tsx";
import "./i18n/i18n";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

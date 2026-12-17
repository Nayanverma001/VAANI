import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/lobster/400.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-tamil/400.css";
import { MeetingOverlay } from "./components/MeetingOverlay.js";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MeetingOverlay />
  </StrictMode>
);

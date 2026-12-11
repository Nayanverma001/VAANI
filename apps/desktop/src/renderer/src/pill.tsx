import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PillApp } from "./components/PillApp.js";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PillApp />
  </StrictMode>
);

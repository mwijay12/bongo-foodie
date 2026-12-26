import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import "../index.css";
import "./admin.css";
import FernlyDashboard from "../components/ui/fernly-project-dashboard";
import { preparePlates } from "../data/menu";
import { startSync } from "../lib/sync";

startSync();
void preparePlates();

createRoot(document.getElementById("admin-root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <FernlyDashboard />
    </MotionConfig>
  </StrictMode>,
);

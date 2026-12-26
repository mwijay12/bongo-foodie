import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { preparePlates } from "./data/menu";
import "./index.css";
import { bootStep } from "./lib/boot";
import { startSmoothScroll, trackPointer } from "./lib/motion";
import { startPwa } from "./lib/pwa";
import { startSync } from "./lib/sync";

bootStep();
startSmoothScroll();
trackPointer();
startPwa();
startSync();

const fonts = Promise.all([document.fonts.load('900 40px "Big Shoulders Display"', "jiji"), document.fonts.load('400 16px "Special Gothic"', "jiji")]);
await Promise.race([Promise.all([preparePlates(), fonts]), new Promise((r) => setTimeout(r, 4000))]);
bootStep();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

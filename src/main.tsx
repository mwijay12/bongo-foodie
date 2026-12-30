import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { bootStep } from "./lib/boot";
import { startSmoothScroll, trackPointer } from "./lib/motion";
import { startPwa } from "./lib/pwa";
import { startSync } from "./lib/sync";

bootStep();
trackPointer();
startPwa();

/*
 * The page renders first; the heavy neighbours arrive after. Smooth scroll
 * (GSAP + Lenis) and the live shop connections (Firebase) both wait for an
 * idle moment, capped so they still land quickly on a busy thread.
 */
const idle = (cb: () => void, timeout: number) => {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout });
  else window.setTimeout(cb, Math.min(400, timeout));
};
idle(() => void startSmoothScroll(), 1500);
idle(() => startSync(), 3000);

/* Boot step two is the fonts; the loader itself is dismissed by the home page. */
void Promise.all([
  document.fonts.load('900 40px "Big Shoulders Display"', "jiji"),
  document.fonts.load('400 16px "Special Gothic"', "jiji"),
]).then(
  () => bootStep(),
  () => bootStep(),
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

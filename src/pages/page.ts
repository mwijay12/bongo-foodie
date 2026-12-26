import { useEffect } from "react";
import { bootLeave, booting, bootStep } from "../lib/boot";

/** Sets the browser title. Pages without the 3D scene also open the loader. */
export function usePage(title: string, opens = false) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    if (!opens || !booting()) return;
    bootStep();
    bootStep();
    bootLeave("iris");
  }, [opens]);
}

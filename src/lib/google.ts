import { useState } from "react";
import { useCopy } from "../i18n/copy";
import { useAdmin } from "../store/admin";
import { signInWithGoogle } from "./auth";

export function useGoogleSignIn() {
  const { lang } = useCopy();
  const applyUser = useAdmin((s) => s.applyUser);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sw = lang === "sw";
  const signIn = async () => {
    setBusy(true);
    setErr(null);
    try {
      const user = await signInWithGoogle();
      applyUser(user.email ?? null);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code === "auth/popup-blocked") setErr(sw ? "Kivuka cha kuingia kimezuiwa. Ruhusu popup kisha ujaribu tena." : "The sign-in popup was blocked. Allow popups and try again.");
      else if (code === "auth/unauthorized-domain") setErr(sw ? "Kikoa hiki hakijaruhusiwa kwenye Firebase Auth." : "This domain is not allowed in Firebase Auth.");
      else if (code === "auth/operation-not-allowed") setErr(sw ? "Kuingia kwa Google hakujawashwa kwenye Firebase." : "Google sign-in is not enabled in Firebase.");
      else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        console.error(e);
        setErr(sw ? "Kuingia hakukufanikiwa. Jaribu tena." : "Sign-in did not work. Try again.");
      }
    }
    setBusy(false);
  };
  return { busy, err, signIn };
}

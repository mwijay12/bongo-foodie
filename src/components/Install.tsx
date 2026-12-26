import { useState } from "react";
import { useCopy } from "../i18n/copy";
import { useInstall } from "../lib/pwa";
import { Btn } from "./ui";

/** The install card on /app: one tap where the browser allows it, clear Safari steps on iPhone. */
export default function InstallCard() {
  const { t } = useCopy(), a = t.app;
  const { available, installed, ios, prompt } = useInstall();
  const [phase, setPhase] = useState<"idle" | "busy" | "accepted" | "dismissed">("idle");

  const go = async () => {
    setPhase("busy");
    const result = await prompt();
    setPhase(result === "accepted" ? "accepted" : result === "dismissed" ? "dismissed" : "idle");
  };

  let body = a.installBrowser;
  if (installed) body = a.installDone;
  else if (available) body = a.installLead;
  else if (ios) body = a.installIos;
  else if (phase === "accepted") body = a.installAccepted;
  else if (phase === "dismissed") body = a.installLater;

  return (
    <section className="install" aria-labelledby="install-title">
      <div>
        <span className="install-tag">{a.installTag}</span>
        <h2 className="dsp" id="install-title">{installed ? a.installOn : a.installTitle}</h2>
        <p>{body}</p>
      </div>
      <div className="install-do">
        {installed ? (
          <strong className="install-ok">{a.installOn}</strong>
        ) : available ? (
          <Btn type="button" tone="ink" onClick={() => void go()} disabled={phase === "busy"}>{phase === "busy" ? a.installBusy : a.installBtn}</Btn>
        ) : phase === "accepted" ? (
          <strong className="install-ok">{a.installAccepted}</strong>
        ) : null}
        <small>{a.installNote}</small>
      </div>
    </section>
  );
}

import type { ReactNode } from "react";
import { BtnLink, Title } from "../components/ui";
import { useCopy } from "../i18n/copy";
import { FlatJiji } from "./Home";
import { usePage } from "./page";

export default function Lost({ text, children }: { text?: string; children?: ReactNode }) {
  const { t } = useCopy();
  usePage(`${t.lost.title} | BongoFoodie`, true);
  return (
    <section className="lost">
      <FlatJiji />
      <div>
        <Title as="h1" text={t.lost.title} instant />
        <p>{text ?? t.lost.body}</p>
        {children ?? <BtnLink to="/" tone="sun">{t.lost.back}</BtnLink>}
      </div>
    </section>
  );
}

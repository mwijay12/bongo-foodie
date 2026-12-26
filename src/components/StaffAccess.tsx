import { useCopy } from "../i18n/copy";
import { useGoogleSignIn } from "../lib/google";
import { ROLE_LABEL, useAdmin } from "../store";
import { Btn, BtnLink } from "./ui";

export function KitchenAccount() {
  const { t, lang } = useCopy(), m = t.me;
  const email = useAdmin((s) => s.email), role = useAdmin((s) => s.role);
  const checked = useAdmin((s) => s.authChecked), logout = useAdmin((s) => s.logout);
  const { busy, err, signIn } = useGoogleSignIn();
  return (
    <section className="me-google" aria-labelledby="me-google-title">
      <div className="me-google-copy">
        <h2 className="dsp" id="me-google-title">{m.staffTitle}</h2>
        <p>{m.staffLead}</p>
      </div>
      <div className="me-google-auth">
        {!checked ? (
          <p className="fine">{m.googleChecking}</p>
        ) : !email ? (
          <>
            <p className="fine">{m.googleOut}</p>
            <Btn type="button" tone="sun" onClick={signIn} disabled={busy}>{busy ? m.googleBusy : m.google}</Btn>
          </>
        ) : (
          <>
            <p className="me-google-who"><span>{m.googleSigned}</span><b>{email}</b></p>
            {role ? (
              <>
                <span className="me-google-role" data-role={role}>{ROLE_LABEL[role][lang]}</span>
                <p className="fine">{m.staffWhat}</p>
                <div className="me-google-actions">
                  <BtnLink to="/admin" tone="ink">{m.openKitchen}</BtnLink>
                  <button type="button" className="link" onClick={logout}>{m.signOut}</button>
                </div>
              </>
            ) : (
              <>
                <p className="err" role="alert">{m.googleNoAccess}</p>
                <div className="me-google-actions">
                  <Btn type="button" tone="sun" onClick={signIn} disabled={busy}>{busy ? m.googleBusy : m.googleOther}</Btn>
                  <button type="button" className="link" onClick={logout}>{m.signOut}</button>
                </div>
              </>
            )}
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </section>
  );
}

export function StaffAccess() {
  const { t } = useCopy(), m = t.me;
  const email = useAdmin((s) => s.email), role = useAdmin((s) => s.role);
  const checked = useAdmin((s) => s.authChecked), logout = useAdmin((s) => s.logout);
  const { busy, err, signIn } = useGoogleSignIn();
  return (
    <aside className="staff-access" aria-label={m.staffTitle}>
      <div className="staff-access-copy">
        <h2 className="dsp">{m.staffTitle}</h2>
        <p>{m.staffCompact}</p>
      </div>
      <div className="staff-access-auth">
        {!checked ? (
          <p className="fine">{m.googleChecking}</p>
        ) : !email ? (
          <Btn type="button" tone="sun" onClick={signIn} disabled={busy}>{busy ? m.googleBusy : m.google}</Btn>
        ) : (
          <>
            <p className="staff-access-who"><span>{m.googleSigned}</span><b>{email}</b></p>
            {role ? (
              <BtnLink to="/admin" tone="ink">{m.openKitchen}</BtnLink>
            ) : (
              <p className="err" role="alert">{m.googleNoAccess}</p>
            )}
            <button type="button" className="link" onClick={logout}>{m.signOut}</button>
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </aside>
  );
}

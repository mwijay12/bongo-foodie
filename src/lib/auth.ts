import type { Auth, Unsubscribe, User } from "firebase/auth";
import { loadApp } from "./firebase";

/*
 * Auth is needed only by the account page, the kitchen desk and the order
 * book watcher — so the SDK (and its popup machinery) loads on first use
 * instead of sitting in the home page's first download.
 */
type FbAuth = typeof import("firebase/auth");

interface AuthBundle {
  auth: Auth;
  f: FbAuth;
  provider: InstanceType<FbAuth["GoogleAuthProvider"]>;
}

let bundleP: Promise<AuthBundle> | null = null;
function bundle(): Promise<AuthBundle> {
  return (bundleP ??= (async () => {
    const f = await import("firebase/auth");
    const app = await loadApp();
    const provider = new f.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    return { auth: f.getAuth(app), f, provider };
  })());
}

/** Tells the app who is signed in. The null callback runs when the popup is closed or the session ends. */
export function watchAuth(onUser: (user: User | null) => void): Unsubscribe {
  let dead = false;
  let unsub: Unsubscribe | undefined;
  (async () => {
    const { auth, f } = await bundle();
    if (dead) return;
    unsub = f.onAuthStateChanged(
      auth,
      (user) => onUser(user),
      (e) => {
        console.error(e);
        onUser(null);
      },
    );
  })().catch((e) => {
    console.error(e);
    onUser(null);
  });
  return () => {
    dead = true;
    unsub?.();
  };
}

/** The auth instance itself, for callers that need the signed-in user's token. Loads the SDK on first use. */
export async function loadAuth(): Promise<Auth> {
  return (await bundle()).auth;
}

export async function signInWithGoogle(): Promise<User> {
  const { auth, f, provider } = await bundle();
  const cred = await f.signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  const { auth, f } = await bundle();
  await f.signOut(auth);
}

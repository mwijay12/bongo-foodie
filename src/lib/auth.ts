import {
  GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut,
  type Unsubscribe, type User,
} from "firebase/auth";
import { app } from "./firebase";

export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

/** Tells the app who is signed in. The null callback runs when the popup is closed or the session ends. */
export function watchAuth(onUser: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(
    auth,
    (user) => onUser(user),
    (e) => {
      console.error(e);
      onUser(null);
    },
  );
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

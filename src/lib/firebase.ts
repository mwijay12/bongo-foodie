import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";

/** The "BongoFoodie Web" app registered under the bongofoodie Firebase project. */
const firebaseConfig = {
  apiKey: "AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8",
  authDomain: "bongofoodie.firebaseapp.com",
  projectId: "bongofoodie",
  storageBucket: "bongofoodie.firebasestorage.app",
  messagingSenderId: "421287037357",
  appId: "1:421287037357:web:eb8428da3649c0568e3924",
};

/*
 * Opening Firebase is deliberately lazy: the home page must paint from its
 * own bundle first, and only then download the SDK and open the connections.
 * Every caller shares the same app and database instance.
 */
let appP: Promise<FirebaseApp> | null = null;
export function loadApp(): Promise<FirebaseApp> {
  return (appP ??= import("firebase/app").then(({ getApp, getApps, initializeApp }) =>
    getApps().length ? getApp() : initializeApp(firebaseConfig),
  ));
}

/**
 * The project's Firestore database is a named database called "default", so the client asks for it
 * by id. The local cache keeps the menu and pending orders readable when the connection drops.
 */
let dbP: Promise<Firestore> | null = null;
export function loadDb(): Promise<Firestore> {
  return (dbP ??= (async () => {
    const app = await loadApp();
    const f = await import("firebase/firestore");
    try {
      return f.initializeFirestore(app, { localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() }) }, "default");
    } catch {
      return f.getFirestore(app, "default");
    }
  })());
}

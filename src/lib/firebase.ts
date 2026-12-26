import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

/** The "BongoFoodie Web" app registered under the bongofoodie Firebase project. */
const firebaseConfig = {
  apiKey: "AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8",
  authDomain: "bongofoodie.firebaseapp.com",
  projectId: "bongofoodie",
  storageBucket: "bongofoodie.firebasestorage.app",
  messagingSenderId: "421287037357",
  appId: "1:421287037357:web:eb8428da3649c0568e3924",
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * The project's Firestore database is a named database called "default", so the client asks for it
 * by id. The local cache keeps the menu and pending orders readable when the connection drops.
 */
function openFirestore() {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }, "default");
  } catch {
    return getFirestore(app, "default");
  }
}
export const db = openFirestore();

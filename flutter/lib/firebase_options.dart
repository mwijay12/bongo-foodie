import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

// ─────────────────────────────────────────────────────────────────────────────
// SAME Firebase project as the web app (src/lib/firebase.ts):
//   projectId: bongofoodie · authDomain: bongofoodie.firebaseapp.com
//   storageBucket: bongofoodie.firebasestorage.app
//   messagingSenderId: 421287037357
//   appId (web): 1:421287037357:web:eb8428da3649c0568e3924
//   apiKey: AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8
//
// Firestore database: the project's default database (named "default" on web).
// The Flutter SDK's default instance points at the same database.
//
// ⚠ Android/iOS need their own app registrations in the SAME project:
//   1. Firebase Console → Add app → Android (package: com.bongofoodie.app)
//      → download google-services.json → android/app/google-services.json
//   2. Add app → iOS (bundle: com.bongofoodie.app)
//      → download GoogleService-Info.plist → ios/Runner/GoogleService-Info.plist
//   3. Run: flutterfire configure   (or paste values below)
// Until then the app runs in OFFLINE/MOCK mode (bundled dishes.json + Hive).
// See FIREBASE.md for full steps. Nothing breaks if Firebase is absent.
// ─────────────────────────────────────────────────────────────────────────────

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      case TargetPlatform.macOS:
        return macos;
      default:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8',
    appId: '1:421287037357:web:eb8428da3649c0568e3924',
    messagingSenderId: '421287037357',
    projectId: 'bongofoodie',
    authDomain: 'bongofoodie.firebaseapp.com',
    storageBucket: 'bongofoodie.firebasestorage.app',
  );

  // TODO: replace after `flutterfire configure` (Android app in same project).
  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8',
    appId: '1:421287037357:android:REPLACE_WITH_ANDROID_APP_ID',
    messagingSenderId: '421287037357',
    projectId: 'bongofoodie',
    storageBucket: 'bongofoodie.firebasestorage.app',
  );

  // TODO: replace after `flutterfire configure` (iOS app in same project).
  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8',
    appId: '1:421287037357:ios:REPLACE_WITH_IOS_APP_ID',
    messagingSenderId: '421287037357',
    projectId: 'bongofoodie',
    storageBucket: 'bongofoodie.firebasestorage.app',
    iosBundleId: 'com.bongofoodie.app',
  );

  static const FirebaseOptions macos = ios;
}

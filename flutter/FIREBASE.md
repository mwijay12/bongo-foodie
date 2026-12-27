# Firebase — SAME project as the web app (`bongofoodie`)

The Flutter app uses **the exact same Firebase project** as the web app in this repo
(`src/lib/firebase.ts`). No new project, no duplicated data.

| | Web (existing) | Flutter (this folder) |
|---|---|---|
| Project ID | `bongofoodie` | `bongofoodie` ✅ |
| Auth domain | `bongofoodie.firebaseapp.com` | same |
| Storage bucket | `bongofoodie.firebasestorage.app` | same |
| Sender ID | `421287037357` | same |
| Firestore DB | default database (named `default`) | default instance → same DB ✅ |
| Rules | `../firestore.rules` (repo root) | reused as-is ✅ |

## Collections shared with web (no migration needed)

| Collection / doc | Written by | Read by |
|---|---|---|
| `orders/{id}` | app + web checkout | staff list (web admin), public get by id |
| `orderContacts/{id}` | app + web (PII split) | staff only |
| `orders/{id}/messages/{msgId}` | app + web chat | both |
| `config/shop` | web admin | app (delivery fee, promo, hours, tills) |
| `config/menu` | web admin | app (price/name overrides, hidden dishes) |
| `dishImages/{dishId}` | web admin | app (photo overrides) |

Order writes match `firestore.rules` exactly: `pay` is only `cash` or `lipa`
(M-Pesa / Airtel Money / Mixx by Yas / Kadi → `lipa`; Fedha Taslimu → `cash`),
`totals.total == subtotal + delivery − discount`, and PII stays in `orderContacts`.

## One-time setup (5 minutes)

```bash
cd flutter
flutter create --platforms=android,ios --project-name bongofoodie .   # generates android/ ios/ (keeps lib/)
flutter pub get
dart pub global activate flutterfire_cli
flutterfire configure   # pick project "bongofoodie", register Android (com.bongofoodie.bongofoodie) + iOS
flutter run
```

`flutterfire configure` writes `lib/firebase_options.dart` + `android/app/google-services.json`
+ `ios/Runner/GoogleService-Info.plist`. Until then the app runs in **offline/mock mode**
(bundled `assets/data/dishes.json` + Hive) — every screen works, orders save locally.

> ⚠ `flutter create .` may overwrite `pubspec.yaml`/`lib/main.dart` on some versions.
> If it does, restore them from git (`git checkout -- pubspec.yaml lib`) — the repo keeps them.

## Enable in Firebase Console (same project)

1. **Authentication** → enable **Anonymous** (guest checkout, like web) + **Google** (staff/customer sign-in).
2. **Firestore** → the `default` database already exists (web uses it). Rules are already deployed from repo root (`firebase deploy --only firestore:rules`).
3. **Storage** → optional; dish photos live in `dishImages` docs as legacy data URLs or Cloudinary secure URLs uploaded via web `/api/upload` (Flutter reads both).

## Swap mock data for Supabase later

`MenuRepository` is the only swap point: replace `load()` with a Supabase query
(`supabase.from('dishes').select()`) and map rows to `Dish.fromJson`. Cart/orders
stay in Hive; `OrderRepository` can point at a Supabase `orders` table instead of
Firestore. See `supabase/schema.sql` for the optional schema.

## Google Login — one-time steps (5 minutes, in Firebase Console)

The app code (GoogleSignIn + Firebase Auth) is ready. Android needs a
registered app + a **stable signing key** so its SHA-1 never changes
between GitHub builds:

1. **Add the stable signing secret** (once): the release keystore
   `flutter/signing/bongofoodie.p12` is committed (password-protected).
   Add its password — shared with the project owner privately — as a
   GitHub Actions secret named `BF_KEYSTORE_PASSWORD`
   (repo → Settings → Secrets and variables → Actions → New repository secret).
   From then on every CI build is signed with the SAME key:
   you can install updates over the old APK, and the SHA-1 below stays valid.
2. **Register the Android app**: Firebase Console → project `bongofoodie`
   → Add app → Android. Package name: `com.bongofoodie.bongofoodie`.
   SHA-1 fingerprint: `96:81:27:16:D1:BE:39:2A:8A:25:74:EF:BE:73:A8:1D:EB:F1:F2:F3`
3. **Download `google-services.json`** and put it at `flutter/google-services.json`,
   then commit + push. CI (tool/native_setup.py) automatically copies it into
   `android/app/`, applies the `com.google.gms.google-services` Gradle plugin,
   and syncs the Android `appId` into `lib/firebase_options.dart`.
4. **Enable providers**: Authentication → Sign-in method → enable
   **Google** (Anonymous is already used for guest checkout, like web).
5. Next merged build: "Ingia na Google" on the Akaunti tab works for real.

Until step 2–3 are done, the button explains that Google sign-in is not
configured yet and guest mode keeps working (orders, cart, tracking).

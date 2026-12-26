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
flutterfire configure   # pick project "bongofoodie", register Android (com.bongofoodie.app) + iOS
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
3. **Storage** → optional; dish photos live in `dishImages` docs (data URLs), same as web.

## Swap mock data for Supabase later

`MenuRepository` is the only swap point: replace `load()` with a Supabase query
(`supabase.from('dishes').select()`) and map rows to `Dish.fromJson`. Cart/orders
stay in Hive; `OrderRepository` can point at a Supabase `orders` table instead of
Firestore. See `supabase/schema.sql` for the optional schema.

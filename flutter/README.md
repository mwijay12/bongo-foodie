# Bongo Foodie — Flutter App 🍽️

Premium Swahili-first food-ordering app for Dar es Salaam. **Flutter + Firebase
(same project as the web app in this repo: `bongofoodie`)**, Riverpod, go_router,
Hive, and the signature **"Saa ya Kiswahili"** time engine — the home hero
auto-switches its sky, dish and poetry to the current Dar es Salaam period.

> The web app (React + Vite) lives in the repo root. This `flutter/` folder is the
> native Android/iOS app. Both share one Firebase project, one Firestore database,
> one menu, one order book.

## Run it

```bash
cd flutter
# 1) Generate the native android/ + ios/ scaffolds (in a temp dir so the
#    app's own lib/ and pubspec.yaml are never overwritten)
mkdir -p /tmp/bf-scaffold
(cd /tmp/bf-scaffold && flutter create --platforms=android,ios --project-name bongofoodie --org com.bongofoodie app)
cp -r /tmp/bf-scaffold/app/android ./android
cp -r /tmp/bf-scaffold/app/ios ./ios
# 2) Apply Bongo Foodie icons + Android permissions + iOS usage strings
python3 tool/native_setup.py
# 3) Run
flutter pub get
flutter run            # works offline immediately (bundled menu + Hive)
```

### 📥 Download the APK (no Flutter needed)

Every push to `main` builds the Android app on GitHub Actions and publishes
**`bongo-foodie.apk`** to the [v1.1.0 Release](https://github.com/mwijay12/bongo-foodie/releases/tag/v1.1.0).
Download it, allow "install unknown apps", and install — the app appears on
your phone as **Bongo Foodie** with its pilau icon. The `.aab` (Play Store)
and an unsigned iOS `.ipa` are attached to the Actions run artifacts.

For live Firebase (shared orders/settings with web): see [FIREBASE.md](./FIREBASE.md)
(`flutterfire configure`, pick project `bongofoodie`).

## What's inside

- **13 screens**: Splash → Onboarding → Home (hero + time-rail) → Menu →
  Dish Detail → Kikapu → Checkout → Tracking → Oda Zangu → Mpishi (+ profile) →
  Dar Yetu → Msaada → Akaunti, plus Vipendwa, Auth (Google/guest) and a floating
  pill bottom nav with an elevated orange cart FAB.
- **Saa ya Kiswahili**: live chip `saa 12:22 jioni · Jiko liko wazi`, period
  buckets Asubuhi/Mchana/Jioni/Usiku (Dar UTC+3), animated sky gradients,
  sun/moon morph, manual override rail docked on the hero.
- **Animations** (flutter-immersive-motion): floating plate + CustomPainter steam,
  letter-by-letter wordmark, dhow crossing the skyline, staggered reveals
  (`flutter_animate`), flying-dot add-to-cart, confetti success, shimmer skeletons,
  route polyline rider, slide-up detail transitions.
- **Data**: 22 dishes (web menu + breakfast/night specials), 3 chefs, 9 add-ons,
  48 Dar delivery areas — all ported from `src/data/menu.ts` + `areas.json`.
  Live overrides from Firestore `config/menu` / `config/shop` / `dishImages`.
- **Payments**: M-Pesa, Airtel Money, Mixx by Yas, Kadi, Fedha Taslimu
  (mapped to Firestore `lipa`/`cash` per `firestore.rules`).
- **Offline-first**: Hive cart/favorites/orders/settings; offline banner
  "Hakuna mtandao — unatumia data iliyohifadhiwa".

## Folder map

```
lib/
  main.dart                  Firebase init (graceful offline fallback) + app shell
  firebase_options.dart      SAME project as web (bongofoodie) — see FIREBASE.md
  app/
    router.dart              go_router — all 13 screens, fade/slide transitions
    theme.dart               EXACT brand palette, Fraunces + Plus Jakarta Sans
    di.dart                  Riverpod providers (cart, clock, menu, orders…)
    strings.dart             Swahili-first copy (EN fallback)
  core/
    utils/swahili_time.dart  Saa ya Kiswahili engine (ported from src/lib/time.ts)
    utils/formatters.dart    TSh formatting, TZ phone validation
    widgets/                 Skyline/dhow/stars/steam/confetti painters, DishImage, steppers…
  data/
    models/models.dart       Dish, Chef, CartItem, AppOrder, ShopSettings…
    repositories/            MenuRepository (JSON + Firestore overrides),
                             OrderRepository (rules-exact writes), AuthRepository
  features/                  splash, onboarding, shell, home, menu, dish_detail,
                             cart, checkout, orders, tracking, chefs, story,
                             help, profile, favorites, auth
assets/
  data/dishes.json           22 dishes + chefs + add-ons (from web menu.ts)
  data/areas.json            48 Dar areas (from web areas.json)
  plates/                    dish photos (from src/assets/plates + art/)
  l10n/app_sw.arb, app_en.arb
app_icons/                   launcher icons — Android (all densities + adaptive) & iOS set
tool/native_setup.py         applies icons + permissions to android/ & ios/ after flutter create
```

## Native build & permissions

- **Android** (`AndroidManifest.xml`, applied by `tool/native_setup.py`):
  `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`, `POST_NOTIFICATIONS`,
  `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, plus `<queries>` for
  https/tel/sms so WhatsApp/call links open under Android 11+ visibility rules.
  App label: **Bongo Foodie**; package `com.bongofoodie.bongofoodie`.
- **iOS**: full `AppIcon.appiconset`, display name **Bongo Foodie**, and a
  Swahili `NSLocationWhenInUseUsageDescription`.
- **CI**: `.github/workflows/flutter-build.yml` (repo root) generates the
  scaffolds if missing, applies the native setup, builds the release APK/AAB
  (+ unsigned IPA), and publishes the APK to GitHub Releases on `main`.

## Swap mock data for Supabase later

Replace `MenuRepository.load()` with a Supabase query and map rows via
`Dish.fromJson`. Optional schema: [supabase/schema.sql](./supabase/schema.sql).
Cart/orders stay in Hive; point `OrderRepository` at Supabase `orders` instead
of Firestore. Nothing else changes.

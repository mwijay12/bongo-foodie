import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/di.dart';
import 'app/router.dart';
import 'app/theme.dart';
import 'data/repositories/repositories.dart';
import 'firebase_options.dart';

/// Bongo Foodie — Flutter + Firebase (same project as web: bongofoodie).
/// If Firebase isn't configured yet, the app runs offline with bundled data.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Edge-to-edge with navy system bars (same as web header/footer) —
  // status icons stay light/readable and never collide with content.
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: AppColors.navy,
    statusBarIconBrightness: Brightness.light,
    statusBarBrightness: Brightness.dark,
    systemNavigationBarColor: AppColors.navy,
    systemNavigationBarIconBrightness: Brightness.light,
    systemNavigationBarDividerColor: Colors.transparent,
  ));
  try {
    await LocalStore.init();
  } catch (_) {/* Hive unavailable — screens still work with defaults */}
  final container = ProviderContainer();
  runApp(UncontrolledProviderScope(container: container, child: const BongoFoodieApp()));
  // Firebase boots in the BACKGROUND with hard timeouts — the app must
  // never sit on a loading screen because of network/Firebase init.
  _initFirebase(container);
}

Future<void> _initFirebase(ProviderContainer container) async {
  try {
    final app = await Firebase.initializeApp(
            options: DefaultFirebaseOptions.currentPlatform)
        .timeout(const Duration(seconds: 8));
    // Default instance → the project's default Firestore database
    // (web calls it "default" — same database, shared orders/settings).
    bindFirebase(FirebaseFirestore.instanceFor(app: app), FirebaseAuth.instance);
    // Anonymous guest session; a failure here must not disable Firestore reads.
    try {
      if (FirebaseAuth.instance.currentUser == null) {
        await FirebaseAuth.instance.signInAnonymously()
            .timeout(const Duration(seconds: 5));
      }
    } catch (_) {}
    // Refresh any menu/settings already loaded while Firebase was starting.
    container.invalidate(menuLoadedProvider);
    container.invalidate(shopSettingsProvider);
  } catch (_) {
    firebaseReady = false; // offline/mock mode — everything still works
  }
}

class BongoFoodieApp extends ConsumerWidget {
  const BongoFoodieApp({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    return MaterialApp.router(
      title: 'Bongo Foodie',
      debugShowCheckedModeBanner: false,
      theme: buildLightTheme(),
      darkTheme: buildDarkTheme(),
      themeMode: settings.dark ? ThemeMode.dark : ThemeMode.light,
      routerConfig: router,
      locale: Locale(settings.sw ? 'sw' : 'en'),
      supportedLocales: const [Locale('sw'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
    );
  }
}

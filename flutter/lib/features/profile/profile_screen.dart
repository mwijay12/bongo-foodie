import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';
import '../../data/repositories/repositories.dart';

/// AKAUNTI (Profile) — avatar + name + points badge, tiles:
/// Anwani, Vipendwa, Oda, Malipo, Lugha SW/EN, Hali ya Giza, Msaada, Toka.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final auth = ref.watch(authRepoProvider);
    final user = auth.user;
    final name = user?.displayName ?? (user?.isAnonymous == false ? user?.email ?? s.guest : s.guest);
    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 110),
        children: [
          // Header
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: AppColors.navy,
              borderRadius: BorderRadius.circular(AppRadius.card)),
            child: Column(children: [
              CircleAvatar(
                radius: 38,
                backgroundColor: AppColors.orange,
                child: Text(name.isNotEmpty ? name[0].toUpperCase() : 'B',
                  style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w900, color: Colors.white))),
              const SizedBox(height: 10),
              Text(name, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                decoration: BoxDecoration(color: AppColors.yellow, borderRadius: BorderRadius.circular(20)),
                child: Text('${s.points} ${settings.points} 🏅',
                  style: const TextStyle(color: AppColors.navy, fontWeight: FontWeight.w900, fontSize: 13)),
              ),
              const SizedBox(height: 10),
              AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.7), height: 50),
            ]),
          ),
          const SizedBox(height: 20),
          _tile(Icons.location_on_rounded, s.myAddresses, () => context.push('/checkout')),
          _tile(Icons.favorite_rounded, s.favorites, () => context.go('/favorites')),
          _tile(Icons.receipt_long_rounded, s.myOrders, () => context.push('/orders')),
          _tile(Icons.payments_rounded, s.payments, () => context.push('/checkout')),
          // Language SW/EN switch
          _tile(Icons.language_rounded, s.language, null, trailing: Row(mainAxisSize: MainAxisSize.min, children: [
            _langBtn('SW', settings.sw, () => ref.read(settingsProvider.notifier).setLang(true)),
            const SizedBox(width: 6),
            _langBtn('EN', !settings.sw, () => ref.read(settingsProvider.notifier).setLang(false)),
          ])),
          // Dark mode toggle
          _tile(Icons.dark_mode_rounded, s.darkMode, null, trailing: Switch(
            value: settings.dark, activeColor: AppColors.orange,
            onChanged: (_) => ref.read(settingsProvider.notifier).toggleDark())),
          _tile(Icons.help_rounded, s.help, () => context.push('/help')),
          _tile(Icons.menu_book_rounded, s.ourStory, () => context.push('/story')),
          const SizedBox(height: 12),
          // Sign in / out
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: AppColors.navy),
              onPressed: () async {
                HapticFeedback.selectionClick();
                if (auth.isSignedIn && user?.isAnonymous == false) {
                  await auth.signOut();
                } else {
                  context.push('/auth');
                }
              },
              child: Text(auth.isSignedIn && user?.isAnonymous == false ? s.logout : s.signInGoogle),
            ),
          ),
          const SizedBox(height: 16),
          Text(s.version, textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
        ],
      ),
    );
  }

  Widget _langBtn(String label, bool active, VoidCallback fn) => GestureDetector(
        onTap: fn,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: active ? AppColors.orange : AppColors.navy08,
            borderRadius: BorderRadius.circular(14)),
          child: Text(label, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13,
            color: active ? Colors.white : AppColors.navy)),
        ),
      );

  Widget _tile(IconData icon, String label, VoidCallback? fn, {Widget? trailing}) =>
      GestureDetector(
        onTap: fn,
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(color: AppColors.white,
            borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
          child: Row(children: [
            Container(width: 40, height: 40,
              decoration: const BoxDecoration(color: AppColors.cream, shape: BoxShape.circle),
              child: Icon(icon, color: AppColors.orange, size: 20)),
            const SizedBox(width: 12),
            Expanded(child: Text(label, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
            trailing ?? const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.navy40),
          ]),
        ),
      ).animate().fadeIn(duration: 300.ms);
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';

/// BOTTOM NAV — floating pill (white, r30, soft shadow, margin 16, safe-area),
/// 5 items with elevated orange circular cart FAB in the center + count badge.
class ShellScreen extends ConsumerWidget {
  final Widget child;
  const ShellScreen({super.key, required this.child});

  static const _tabs = [
    ('/home', Icons.home_rounded, 'Nyumbani'),
    ('/menu', Icons.restaurant_menu_rounded, 'Menyu'),
    ('/cart', Icons.shopping_cart_rounded, 'Kikapu'),
    ('/favorites', Icons.star_rounded, 'Vipendwa'),
    ('/profile', Icons.person_rounded, 'Akaunti'),
  ];

  int _indexFor(String loc) {
    for (var i = 0; i < _tabs.length; i++) {
      if (loc.startsWith(_tabs[i].$1)) return i;
    }
    return 0;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final loc = GoRouterState.of(context).uri.toString();
    final idx = _indexFor(loc);
    final count = ref.watch(cartCountProvider);
    final s = ref.watch(stringsProvider);
    final labels = [s.home, s.menu, s.cart, s.favorites, s.account];
    return Scaffold(
      body: Stack(children: [
        child,
        // Floating pill nav
        Positioned(
          left: 16, right: 16, bottom: 12,
          child: SafeArea(
            child: Container(
              height: 68,
              decoration: BoxDecoration(
                color: AppColors.white, borderRadius: BorderRadius.circular(30),
                boxShadow: [cardShadow()]),
              child: Row(children: [
                for (var i = 0; i < _tabs.length; i++)
                  if (i == 2)
                    _cartFab(context, count, labels[i], idx == i)
                  else
                    _navItem(context, i, idx == i, labels[i]),
              ]),
            ),
          ),
        ),
      ]),
    );
  }

  Widget _navItem(BuildContext context, int i, bool active, String label) {
    final (path, icon, _) = _tabs[i];
    return Expanded(
      child: InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          context.go(path);
        },
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(icon, color: active ? AppColors.orange : AppColors.navy40, size: 24),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(
            fontSize: 11, fontWeight: FontWeight.w700,
            color: active ? AppColors.orange : AppColors.navy40)),
        ]),
      ),
    );
  }

  Widget _cartFab(BuildContext context, int count, String label, bool active) {
    return Expanded(
      child: InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          context.push('/cart');
        },
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Stack(children: [
            Container(
              width: 52, height: 52,
              decoration: BoxDecoration(
                color: AppColors.orange, shape: BoxShape.circle,
                boxShadow: [orangeGlow()]),
              child: const Icon(Icons.shopping_cart_rounded, color: Colors.white, size: 24),
            ),
            if (count > 0)
              Positioned(
                right: -2, top: -2,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  decoration: BoxDecoration(
                    color: AppColors.navy, borderRadius: BorderRadius.circular(10)),
                  child: Text('$count', style: const TextStyle(
                    color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
                ),
              ),
          ]),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(
            fontSize: 11, fontWeight: FontWeight.w700,
            color: active ? AppColors.orange : AppColors.navy40)),
        ]),
      ),
    );
  }
}

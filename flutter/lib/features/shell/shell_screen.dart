import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';

/// BOTTOM NAV — full-width navy bar like the website footer:
/// Nyumbani · Menyu · Mpishi · Oda · Kikapu · Akaunti.
/// Icons + labels, orange active state with a dot indicator on top,
/// cart count badge. The navy strip above the content keeps the
/// status bar area the same color (no overlap with phone clock/battery).
class ShellScreen extends ConsumerWidget {
  final Widget child;
  const ShellScreen({super.key, required this.child});

  static const _tabs = [
    ('/home', Icons.location_city_rounded),
    ('/menu', Icons.restaurant_menu_rounded),
    ('/mpishi', Icons.soup_kitchen_rounded),
    ('/orders', Icons.location_on_rounded),
    ('/cart', Icons.shopping_basket_rounded),
    ('/profile', Icons.person_rounded),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final labels = settings.sw
        ? const ['Nyumbani', 'Menyu', 'Mpishi', 'Oda', 'Kikapu', 'Akaunti']
        : const ['Home', 'Menu', 'Chef', 'Orders', 'Cart', 'Account'];
    final loc = GoRouterState.of(context).uri.path;
    var idx = 0;
    for (var i = 0; i < _tabs.length; i++) {
      if (loc.startsWith(_tabs[i].$1)) {
        idx = i;
        break;
      }
    }
    final count = ref.watch(cartCountProvider);
    return Scaffold(
      body: ColoredBox(
        color: AppColors.navy,
        child: SafeArea(top: true, bottom: false, child: child),
      ),
      bottomNavigationBar: Container(
        color: AppColors.navy,
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 66,
            child: Row(children: [
              for (var i = 0; i < _tabs.length; i++)
                Expanded(child: _item(context, i, i == idx, labels[i], count)),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _item(BuildContext context, int i, bool active, String label, int cartCount) {
    final (path, icon) = _tabs[i];
    final color = active ? AppColors.orange : Colors.white.withValues(alpha: 0.62);
    return InkWell(
      onTap: () {
        HapticFeedback.selectionClick();
        context.go(path);
      },
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Container(
          width: 6, height: 6,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: active ? AppColors.orange : Colors.transparent)),
        const SizedBox(height: 3),
        Stack(clipBehavior: Clip.none, children: [
          Icon(icon, color: color, size: 24),
          if (i == 4 && cartCount > 0)
            Positioned(
              right: -8, top: -4,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                decoration: BoxDecoration(
                  color: AppColors.orange, borderRadius: BorderRadius.circular(10)),
                child: Text('$cartCount',
                  style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800)),
              ),
            ),
        ]),
        const SizedBox(height: 2),
        Text(label, style: TextStyle(color: color, fontSize: 10.5, fontWeight: FontWeight.w700)),
      ]),
    );
  }
}

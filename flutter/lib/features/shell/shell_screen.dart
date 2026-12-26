import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';

/// BOTTOM NAV — floating pill dock hovering above the bottom edge:
/// translucent navy surface with backdrop blur, soft elevation, generous
/// side margins, and a smooth animated active indicator. 5 destinations:
/// Nyumbani · Menyu · Mpishi (raised center) · Oda · Kikapu.
/// (Akaunti lives in the home header avatar + Zaidi menu.)
/// Contrast: white/orange labels on deep navy clear WCAG AA.
class ShellScreen extends ConsumerWidget {
  final Widget child;
  const ShellScreen({super.key, required this.child});

  static const _tabs = [
    ('/home', Icons.location_city_rounded),
    ('/menu', Icons.restaurant_menu_rounded),
    ('/mpishi', Icons.soup_kitchen_rounded),
    ('/orders', Icons.location_on_rounded),
    ('/cart', Icons.shopping_basket_rounded),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final labels = settings.sw
        ? const ['Nyumbani', 'Menyu', 'Mpishi', 'Oda', 'Kikapu']
        : const ['Home', 'Menu', 'Chef', 'Orders', 'Cart'];
    final loc = GoRouterState.of(context).uri.path;
    var idx = 0;
    for (var i = 0; i < _tabs.length; i++) {
      if (loc.startsWith(_tabs[i].$1)) {
        idx = i;
        break;
      }
    }
    final count = ref.watch(cartCountProvider);
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    return Scaffold(
      body: Stack(clipBehavior: Clip.none, children: [
        ColoredBox(
          color: AppColors.navy,
          child: SafeArea(top: true, bottom: false, child: child),
        ),
        Positioned(
          left: 16, right: 16, bottom: 12 + bottomInset,
          child: _pill(context, idx, labels, count),
        ),
      ]),
    );
  }

  Widget _pill(BuildContext context, int idx, List<String> labels, int count) {
    return Container(
      height: 72,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(36),
        boxShadow: [
          BoxShadow(
            color: AppColors.navy.withValues(alpha: 0.30),
            blurRadius: 26, offset: const Offset(0, 12)),
        ],
      ),
      child: Stack(clipBehavior: Clip.none, children: [
        // Translucent blurred surface (content glows through)
        Positioned.fill(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(36),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
              child: Container(
                decoration: BoxDecoration(
                  color: AppColors.navy.withValues(alpha: 0.86),
                  borderRadius: BorderRadius.circular(36),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                ),
              ),
            ),
          ),
        ),
        Row(children: [
          for (var i = 0; i < _tabs.length; i++)
            Expanded(child: i == 2
                ? _centerItem(context, labels[i], count)
                : _item(context, i, i == idx, labels[i], count)),
        ]),
      ]),
    );
  }

  Widget _item(BuildContext context, int i, bool active, String label, int cartCount) {
    final (path, icon) = _tabs[i];
    final labelColor = active ? AppColors.orange : Colors.white.withValues(alpha: 0.72);
    return InkWell(
      borderRadius: BorderRadius.circular(36),
      onTap: () {
        HapticFeedback.selectionClick();
        context.go(path);
      },
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOutCubic,
          width: 46, height: 32,
          decoration: BoxDecoration(
            color: active ? AppColors.orangePressed : Colors.transparent,
            borderRadius: BorderRadius.circular(20)),
          child: Stack(clipBehavior: Clip.none, children: [
            Center(child: Icon(icon, size: 21,
              color: active ? Colors.white : Colors.white.withValues(alpha: 0.78))),
            if (i == 4 && cartCount > 0)
              Positioned(
                right: 2, top: -3,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  decoration: BoxDecoration(
                    color: AppColors.orange, borderRadius: BorderRadius.circular(10)),
                  child: Text('$cartCount',
                    style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800)),
                ),
              ),
          ]),
        ),
        const SizedBox(height: 2),
        Text(label, style: TextStyle(
          color: labelColor, fontSize: 10.5, fontWeight: FontWeight.w700)),
      ]),
    );
  }

  /// Raised center button — Mpishi (AI chef), the signature action.
  Widget _centerItem(BuildContext context, String label, int count) {
    return InkWell(
      borderRadius: BorderRadius.circular(36),
      onTap: () {
        HapticFeedback.mediumImpact();
        context.go('/mpishi');
      },
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Transform.translate(
          offset: const Offset(0, -13),
          child: Container(
            width: 54, height: 54,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: const LinearGradient(
                colors: [AppColors.orange, AppColors.orangePressed],
                begin: Alignment.topLeft, end: Alignment.bottomRight),
              boxShadow: [orangeGlow()],
              border: Border.all(color: Colors.white.withValues(alpha: 0.35), width: 1.5),
            ),
            child: const Icon(Icons.soup_kitchen_rounded, color: Colors.white, size: 26),
          ),
        ),
        Transform.translate(
          offset: const Offset(0, -9),
          child: Text(label, style: const TextStyle(
            color: AppColors.orange, fontSize: 10.5, fontWeight: FontWeight.w800)),
        ),
      ]),
    );
  }
}

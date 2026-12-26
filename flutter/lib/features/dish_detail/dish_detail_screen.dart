import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common.dart';
import '../../data/models/models.dart';

/// DISH DETAIL — transparent appbar over hero image, price chip, meta,
/// description expand, ingredients, variations + extras, sticky add-to-cart
/// bar with stepper inside, flying-dot to cart badge + haptic.
class DishDetailScreen extends ConsumerStatefulWidget {
  final String dishId;
  const DishDetailScreen({super.key, required this.dishId});
  @override
  ConsumerState<DishDetailScreen> createState() => _DishDetailScreenState();
}

class _DishDetailScreenState extends ConsumerState<DishDetailScreen> {
  int _qty = 1;
  String _variation = '';
  final Set<String> _extras = {};
  bool _expanded = false;
  bool _justAdded = false;
  Timer? _addedTimer;
  final _btnKey = GlobalKey();

  @override
  void dispose() {
    _addedTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final dish = ref.watch(dishByIdProvider(widget.dishId));
    if (dish == null) {
      return Scaffold(appBar: AppBar(), body: const Center(child: Text('Sahani haikupatikani')));
    }
    final chef = ref.watch(chefByIdProvider(dish.chefId));
    if (_variation.isEmpty && dish.variations.isNotEmpty) {
      _variation = dish.variations.first.label;
    }
    var unit = dish.price;
    if (_variation.isNotEmpty) {
      for (final v in dish.variations) {
        if (v.label == _variation) unit = v.price;
      }
    }
    for (final e in _extras) {
      unit += ref.watch(menuRepoProvider).addons[e]?.price ?? 0;
    }
    final total = unit * _qty;

    return Scaffold(
      body: Stack(children: [
        CustomScrollView(slivers: [
          SliverAppBar(
            expandedHeight: 320, pinned: true,
            backgroundColor: AppColors.sky,
            leading: _circleBtn(Icons.arrow_back_rounded, () => context.pop()),
            actions: [
              _circleBtn(Icons.chat_rounded, () async {
                await launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(dish.name)}'));
              }, bg: const Color(0xFF22C55E), iconColor: Colors.white),
              FavButton(dishId: dish.id),
              const SizedBox(width: 8),
            ],
            flexibleSpace: FlexibleSpaceBar(
              background: Stack(children: [
                Hero(tag: 'dish-${dish.id}',
                  child: DishImage(dish: dish, width: double.infinity, height: 320)),
                // Top scrim so buttons/status icons stay readable on light photos
                Positioned(top: 0, left: 0, right: 0, height: 96,
                  child: DecoratedBox(decoration: BoxDecoration(
                    gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter,
                      colors: [AppColors.navy.withValues(alpha: 0.35), Colors.transparent])))),
                // Floating orange price chip
                Positioned(
                  bottom: 14, left: 20,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                    decoration: BoxDecoration(color: AppColors.orange,
                      borderRadius: BorderRadius.circular(20), boxShadow: [orangeGlow()]),
                    child: Text(tsh(unit),
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 17)),
                  ),
                ),
              ]),
            ),
          ),
          SliverToBoxAdapter(child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 130),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(dish.nameFor(settings.sw), style: displayStyle(size: 32))
                .animate().fadeIn(duration: 350.ms).slideY(begin: 0.08, end: 0, duration: 350.ms),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                _meta('${dish.kcal} Cal.'),
                _meta(prepText(dish.prepMinutes, sw: settings.sw)),
                _meta('★ ${dish.rating.toStringAsFixed(1)} (${dish.reviews}+)'),
                if (chef != null) _meta(chef.name),
                if (dish.spice > 0) _meta('${'●' * dish.spice}${'○' * (3 - dish.spice)}'),
              ]),
              const SizedBox(height: 20),
              Text(s.description, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              Text(dish.description,
                maxLines: _expanded ? null : 3, overflow: _expanded ? TextOverflow.visible : TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 15, height: 1.5)),
              GestureDetector(
                onTap: () => setState(() => _expanded = !_expanded),
                child: Text(_expanded ? s.showLess : s.readMore,
                  style: const TextStyle(color: AppColors.orange, fontWeight: FontWeight.w800))),
              const SizedBox(height: 20),
              Text(s.ingredients, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              for (final ing in dish.ingredients)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Row(children: [
                    const Icon(Icons.check_circle_rounded, color: AppColors.green, size: 16),
                    const SizedBox(width: 8),
                    Text(ing, style: const TextStyle(fontSize: 15)),
                  ]),
                ),
              if (dish.variations.isNotEmpty) ...[
                const SizedBox(height: 20),
                Text(settings.sw ? 'Ukubwa' : 'Size', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 8),
                for (final v in dish.variations)
                  RadioListTile<String>(
                    value: v.label, groupValue: _variation,
                    title: Text(v.label, style: const TextStyle(fontWeight: FontWeight.w700)),
                    secondary: PriceText(v.price, size: 14),
                    onChanged: (val) => setState(() => _variation = val ?? ''),
                  ),
              ],
              if (dish.extras.isNotEmpty) ...[
                const SizedBox(height: 20),
                Text(settings.sw ? 'Ongeza' : 'Extras', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 8),
                for (final eid in dish.extras)
                  Builder(builder: (_) {
                    final addon = ref.watch(menuRepoProvider).addons[eid];
                    if (addon == null) return const SizedBox.shrink();
                    return CheckboxListTile(
                      value: _extras.contains(eid),
                      title: Text(addon.nameFor(settings.sw)),
                      secondary: PriceText(addon.price, size: 14),
                      onChanged: (val) => setState(() {
                        val == true ? _extras.add(eid) : _extras.remove(eid);
                      }),
                    );
                  }),
              ],
            ]),
          )),
        ]),
        // ── Sticky bottom bar: orange button with stepper INSIDE ──
        Positioned(
          left: 16, right: 16, bottom: 16,
          child: SafeArea(
            child: Container(
              key: _btnKey,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.orange, borderRadius: BorderRadius.circular(AppRadius.pill),
                boxShadow: [orangeGlow()]),
              child: Row(children: [
                // Stepper inside the button
                Container(
                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.22),
                    borderRadius: BorderRadius.circular(AppRadius.pill)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    _stepBtn(Icons.remove, () => setState(() => _qty = (_qty - 1).clamp(1, 20))),
                    SizedBox(width: 26, child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 180),
                      transitionBuilder: (child, anim) => ScaleTransition(scale: anim, child: child),
                      child: Text('$_qty', key: ValueKey(_qty), textAlign: TextAlign.center,
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15)))),
                    _stepBtn(Icons.add, () => setState(() => _qty = (_qty + 1).clamp(1, 20))),
                  ]),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: GestureDetector(
                    onTap: () async {
                      HapticFeedback.mediumImpact();
                      ref.read(cartProvider.notifier).add(CartItem(
                        dishId: dish.id, variation: _variation,
                        addonIds: _extras.toList(), qty: _qty));
                      final box = _btnKey.currentContext?.findRenderObject() as RenderBox?;
                      final pos = box != null ? box.localToGlobal(Offset.zero) : const Offset(200, 700);
                      await flyToCart(context, pos + Offset(box?.size.width ?? 200, 20));
                      if (context.mounted) {
                        setState(() => _justAdded = true);
                        _addedTimer?.cancel();
                        _addedTimer = Timer(const Duration(milliseconds: 1500), () {
                          if (mounted) setState(() => _justAdded = false);
                        });
                        showBongoToast(context, s.addedToast);
                      }
                    },
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 220),
                      child: _justAdded
                          ? Row(key: const ValueKey('added'), mainAxisSize: MainAxisSize.min,
                              mainAxisAlignment: MainAxisAlignment.center, children: [
                              const Icon(Icons.check_rounded, color: Colors.white, size: 18),
                              const SizedBox(width: 6),
                              Text(settings.sw ? 'Imewekwa kikapuni!' : 'Added to cart!',
                                style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w900)),
                            ])
                          : Text('${s.addToCart} · ${tsh(total)}', key: const ValueKey('add'),
                              textAlign: TextAlign.center,
                              style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w900))),
                  ),
                ),
              ]),
            ).animate().slideY(begin: 0.4, end: 0, duration: 400.ms, curve: Curves.easeOutCubic),
          ),
        ),
      ]),
    );
  }

  Widget _circleBtn(IconData icon, VoidCallback fn,
          {Color bg = Colors.white, Color iconColor = AppColors.navy}) =>
      GestureDetector(
        onTap: fn,
        child: Container(
          width: 40, height: 40, margin: const EdgeInsets.all(6),
          decoration: BoxDecoration(color: bg, shape: BoxShape.circle, boxShadow: [cardShadow()]),
          child: Icon(icon, size: 20, color: iconColor)),
      );

  Widget _meta(String t) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(14),
          boxShadow: [cardShadow()]),
        child: Text(t, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)));

  Widget _stepBtn(IconData icon, VoidCallback fn) => InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          fn();
        },
        child: Padding(padding: const EdgeInsets.all(10),
          child: Icon(icon, color: Colors.white, size: 18)),
      );
}

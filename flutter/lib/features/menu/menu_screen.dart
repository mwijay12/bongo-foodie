import 'package:flutter/material.dart' hide DayPeriod;
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/swahili_time.dart';
import '../../core/widgets/common.dart';
import '../../data/models/models.dart';

/// MENU (Menyu) — sticky search + filter chips, 2-col grid, shimmer, pull-refresh.
class MenuScreen extends ConsumerStatefulWidget {
  const MenuScreen({super.key});
  @override
  ConsumerState<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends ConsumerState<MenuScreen> {
  String _q = '';
  String _filter = 'zote';

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final loaded = ref.watch(menuLoadedProvider);
    final dishes = ref.watch(dishesProvider);
    final period = ref.watch(effectivePeriodProvider);

    final chips = [
      ('zote', s.all), ('asubuhi', 'Asubuhi'), ('mchana', 'Mchana'),
      ('jioni', 'Jioni'), ('usiku', 'Usiku'), ('mpya', s.new_),
    ];
    var list = dishes.toList();
    if (_filter == 'mpya') {
      list = list.where((d) => d.isPopular).toList();
    } else if (_filter != 'zote') {
      list = list.where((d) => d.suits(_filter)).toList();
    }
    if (_q.trim().isNotEmpty) {
      final q = _q.trim().toLowerCase();
      list = list.where((d) =>
          d.name.toLowerCase().contains(q) || d.nameEn.toLowerCase().contains(q)).toList();
    }

    return Scaffold(
      appBar: AppBar(title: Text(s.menu, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: RefreshIndicator(
        onRefresh: () async => ref.invalidate(menuLoadedProvider),
        child: CustomScrollView(slivers: [
          SliverToBoxAdapter(child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
            child: TextField(
              onChanged: (v) => setState(() => _q = v),
              decoration: InputDecoration(
                hintText: s.searchHint, prefixIcon: const Icon(Icons.search_rounded)),
            ),
          )),
          SliverToBoxAdapter(child: SizedBox(
            height: 46,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
              itemCount: chips.length,
              itemBuilder: (_, i) {
                final (id, label) = chips[i];
                final active = _filter == id;
                return GestureDetector(
                  onTap: () {
                    HapticFeedback.selectionClick();
                    setState(() => _filter = id);
                  },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.only(right: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(
                      color: active ? AppColors.orange : AppColors.white,
                      borderRadius: BorderRadius.circular(AppRadius.chip),
                      boxShadow: [cardShadow()]),
                    child: Text(label, style: TextStyle(
                      fontWeight: FontWeight.w800, fontSize: 13,
                      color: active ? Colors.white : AppColors.navy)),
                  ),
                );
              },
            ),
          )),
          if (loaded.isLoading)
            SliverPadding(
              padding: const EdgeInsets.all(20),
              sliver: SliverGrid.builder(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2, mainAxisSpacing: 14, crossAxisSpacing: 14, childAspectRatio: 0.82),
                itemCount: 6, itemBuilder: (_, __) => const SkeletonCard()),
            )
          else if (list.isEmpty)
            SliverFillRemaining(child: Center(child: Column(
              mainAxisAlignment: MainAxisAlignment.center, children: [
                const Icon(Icons.dinner_dining_rounded, size: 56, color: AppColors.orange),
                const SizedBox(height: 12),
                Text(settings.sw ? 'Hakuna sahani inayolingana.' : 'No dishes match.',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              ])))
          else
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 110),
              sliver: SliverGrid.builder(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2, mainAxisSpacing: 14, crossAxisSpacing: 14, childAspectRatio: 0.82),
                itemCount: list.length,
                itemBuilder: (_, i) => _DishGridCard(dish: list[i], index: i),
              ),
            ),
        ]),
      ),
    );
  }
}

class _DishGridCard extends ConsumerWidget {
  final Dish dish;
  final int index;
  const _DishGridCard({required this.dish, required this.index});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final chef = ref.watch(chefByIdProvider(dish.chefId));
    return GestureDetector(
      onTap: () => context.push('/dish/${dish.id}'),
      child: Container(
        decoration: BoxDecoration(color: AppColors.white,
          borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Stack(children: [
            ClipRRect(
              borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.card)),
              child: Hero(tag: 'dish-${dish.id}',
                child: DishImage(dish: dish, width: double.infinity, height: 110))),
            Positioned(top: 8, right: 8, child: FavButton(dishId: dish.id)),
            Positioned(bottom: 8, left: 8, child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.92),
                borderRadius: BorderRadius.circular(12)),
              child: Text(prepText(dish.prepMinutes, sw: settings.sw),
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)))),
          ]),
          Padding(
            padding: const EdgeInsets.all(10),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(dish.nameFor(settings.sw),
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                maxLines: 1, overflow: TextOverflow.ellipsis),
              Text('${chef?.name ?? ''} · ★ ${dish.rating.toStringAsFixed(1)}',
                style: const TextStyle(fontSize: 11, color: AppColors.navy40)),
              const SizedBox(height: 6),
              Row(children: [
                PriceText(dish.price, size: 14),
                const Spacer(),
                GestureDetector(
                  onTap: () {
                    HapticFeedback.lightImpact();
                    ref.read(cartProvider.notifier).add(CartItem(dishId: dish.id));
                    showBongoToast(context, ref.read(stringsProvider).addedToast);
                  },
                  child: Container(
                    width: 32, height: 32,
                    decoration: BoxDecoration(color: AppColors.orange, shape: BoxShape.circle,
                      boxShadow: [orangeGlow()]),
                    child: const Icon(Icons.add, color: Colors.white, size: 18)),
                ),
              ]),
            ]),
          ),
        ]),
      ).animate().fadeIn(delay: (index * 50).ms).slideY(begin: 0.06, end: 0, duration: 350.ms),
    );
  }
}

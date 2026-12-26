import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common.dart';
import '../../data/models/models.dart';

/// Chef profile — cover, bio, their dishes grid.
class ChefProfileScreen extends ConsumerWidget {
  final String chefId;
  const ChefProfileScreen({super.key, required this.chefId});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final chef = ref.watch(chefByIdProvider(chefId));
    if (chef == null) {
      return Scaffold(appBar: AppBar(), body: const Center(child: Text('Mpishi haikupatikani')));
    }
    final dishes = ref.watch(dishesProvider).where((d) => d.chefId == chefId).toList();
    return Scaffold(
      body: CustomScrollView(slivers: [
        SliverAppBar(
          expandedHeight: 220, pinned: true,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
          flexibleSpace: FlexibleSpaceBar(
            background: Stack(children: [
              DishImage(dish: Dish(id: chef.id, name: chef.name, nameEn: chef.name,
                storyLine: '', description: '', ingredients: const [], price: 0,
                image: chef.avatar, periods: const [], category: '', chefId: chef.id,
                rating: chef.rating, kcal: 0, prepMinutes: 0), width: double.infinity, height: 220),
              Container(decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter,
                  colors: [Colors.transparent, AppColors.navy.withValues(alpha: 0.55)]))),
            ]),
          ),
        ),
        SliverToBoxAdapter(child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              ChefAvatar(chef: chef, radius: 34),
              const SizedBox(width: 14),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(chef.name, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900)),
                Text(chef.specialty, style: const TextStyle(color: AppColors.navy40)),
                Text('★ ${chef.rating.toStringAsFixed(1)} · ${chef.dishesCount} ${settings.sw ? 'sahani' : 'dishes'}',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              ])),
            ]),
            const SizedBox(height: 14),
            Text(chef.bio, style: const TextStyle(fontSize: 15, height: 1.5)),
            const SizedBox(height: 20),
            Text(s.dishesByChef, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            for (final d in dishes)
              GestureDetector(
                onTap: () => context.push('/dish/${d.id}'),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: AppColors.white,
                    borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
                  child: Row(children: [
                    ClipRRect(borderRadius: BorderRadius.circular(16),
                      child: DishImage(dish: d, width: 64, height: 64)),
                    const SizedBox(width: 12),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(d.nameFor(settings.sw),
                        style: const TextStyle(fontWeight: FontWeight.w800)),
                      Text(prepText(d.prepMinutes, sw: settings.sw),
                        style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
                    ])),
                    PriceText(d.price, size: 15),
                    const SizedBox(width: 8),
                    GestureDetector(
                      onTap: () {
                        HapticFeedback.lightImpact();
                        ref.read(cartProvider.notifier).add(CartItem(dishId: d.id));
                        showBongoToast(context, s.addedToast);
                      },
                      child: Container(width: 34, height: 34,
                        decoration: BoxDecoration(color: AppColors.orange, shape: BoxShape.circle),
                        child: const Icon(Icons.add, color: Colors.white, size: 20)),
                    ),
                  ]),
                ).animate().fadeIn(duration: 300.ms),
              ),
          ]),
        )),
      ]),
    );
  }
}

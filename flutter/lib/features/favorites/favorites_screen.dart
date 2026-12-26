import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common.dart';

/// VIPENDWA — favorite dishes grid (Hive-persisted).
class FavoritesScreen extends ConsumerWidget {
  const FavoritesScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final favIds = ref.watch(favoritesProvider);
    final dishes = ref.watch(dishesProvider).where((d) => favIds.contains(d.id)).toList();
    return Scaffold(
      appBar: AppBar(title: Text(s.favorites,
        style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: dishes.isEmpty
          ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              const Icon(Icons.star_rounded, size: 64, color: AppColors.yellow),
              const SizedBox(height: 12),
              Text(settings.sw ? 'Hakuna vipendwa bado' : 'No favorites yet',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: () => context.go('/menu'), child: Text(s.openMenu)),
            ]))
          : GridView.builder(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 110),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2, mainAxisSpacing: 14, crossAxisSpacing: 14, childAspectRatio: 0.82),
              itemCount: dishes.length,
              itemBuilder: (_, i) {
                final d = dishes[i];
                return GestureDetector(
                  onTap: () => context.push('/dish/${d.id}'),
                  child: Container(
                    decoration: BoxDecoration(color: AppColors.white,
                      borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Stack(children: [
                        ClipRRect(
                          borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.card)),
                          child: DishImage(dish: d, width: double.infinity, height: 110)),
                        Positioned(top: 8, right: 8, child: FavButton(dishId: d.id)),
                      ]),
                      Padding(
                        padding: const EdgeInsets.all(10),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(d.nameFor(settings.sw),
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                            maxLines: 1, overflow: TextOverflow.ellipsis),
                          const SizedBox(height: 4),
                          PriceText(d.price, size: 14),
                        ]),
                      ),
                    ]),
                  ).animate().fadeIn(delay: (i * 60).ms),
                );
              },
            ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/widgets/common.dart';
import '../../data/models/models.dart';

/// MPISHI (Chefs) — grid cards: avatar, name, specialty, rating,
/// dishes count, "Fuatilia" button.
class ChefsScreen extends ConsumerWidget {
  const ChefsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final chefs = ref.watch(chefsProvider);
    final followed = ref.watch(followedChefsProvider);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text(s.ourChefs, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: GridView.builder(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2, mainAxisSpacing: 14, crossAxisSpacing: 14, childAspectRatio: 0.88),
        itemCount: chefs.length,
        itemBuilder: (_, i) {
          final c = chefs[i];
          final isF = followed.contains(c.id);
          return GestureDetector(
            onTap: () => context.push('/chef/${c.id}'),
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(color: AppColors.white,
                borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
              child: Column(children: [
                ChefAvatar(chef: c, radius: 36),
                const SizedBox(height: 10),
                Text(c.name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                Text(c.specialty, style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
                const SizedBox(height: 4),
                Text('★ ${c.rating.toStringAsFixed(1)} · ${c.dishesCount} ${ref.watch(stringsProvider).sw ? 'sahani' : 'dishes'}',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                const Spacer(),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: isF ? AppColors.navy : AppColors.orange,
                      minimumSize: const Size.fromHeight(42)),
                    onPressed: () {
                      HapticFeedback.selectionClick();
                      final next = {...followed};
                      isF ? next.remove(c.id) : next.add(c.id);
                      ref.read(followedChefsProvider.notifier).state = next;
                    },
                    child: Text(isF ? s.following : s.follow,
                      style: const TextStyle(fontSize: 13)),
                  ),
                ),
              ]),
            ).animate().fadeIn(delay: (i * 80).ms).slideY(begin: 0.06, end: 0, duration: 350.ms),
          );
        },
      ),
    );
  }
}

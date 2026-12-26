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

/// ODA ZANGU — history cards with status chips + "Oda Tena" one-tap reorder.
class OrdersScreen extends ConsumerWidget {
  const OrdersScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final orders = ref.watch(ordersProvider);
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text(s.myOrders, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: orders.isEmpty
          ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              const Text('🧾', style: TextStyle(fontSize: 64)),
              const SizedBox(height: 12),
              Text(s.noOrders, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              Text(s.noOrdersBody, style: const TextStyle(color: AppColors.navy40)),
              const SizedBox(height: 16),
              ElevatedButton(onPressed: () => context.go('/menu'), child: Text(s.openMenu)),
            ]))
          : ListView.builder(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
              itemCount: orders.length,
              itemBuilder: (_, i) => _OrderCard(order: orders[i], index: i),
            ),
    );
  }
}

class _OrderCard extends ConsumerWidget {
  final AppOrder order;
  final int index;
  const _OrderCard({required this.order, required this.index});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final (chip, color) = order.isCancelled
        ? (settings.sw ? 'Imeghairiwa' : 'Cancelled', AppColors.orangePressed)
        : order.isReceived
            ? (settings.sw ? 'Imefika 🎉' : 'Delivered 🎉', AppColors.green)
            : order.isSent
                ? (settings.sw ? 'Njiani 🛵' : 'On the road 🛵', AppColors.orange)
                : (settings.sw ? 'Imepokelewa' : 'Received', AppColors.navy);
    return GestureDetector(
      onTap: () => context.push('/tracking/${order.id}'),
      child: Container(
        margin: const EdgeInsets.only(bottom: 14),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: AppColors.white,
          borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Text('#${order.id}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
            const Spacer(),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12)),
              child: Text(chip, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w800)),
            ),
          ]),
          const SizedBox(height: 4),
          Text(swahiliClockAt(order.createdAt, sw: settings.sw),
            style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
          const SizedBox(height: 8),
          for (final l in order.lines.take(3))
            Text('${l.qty} × ${settings.sw ? l.name : l.nameEn}',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          if (order.lines.length > 3)
            Text('+${order.lines.length - 3} ${settings.sw ? 'zaidi' : 'more'}',
              style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
          const SizedBox(height: 10),
          Row(children: [
            PriceText(order.totals.total, size: 16),
            const Spacer(),
            GestureDetector(
              onTap: () {
                HapticFeedback.lightImpact();
                for (final l in order.lines) {
                  ref.read(cartProvider.notifier).add(CartItem(dishId: l.id, qty: l.qty));
                }
                showBongoToast(context, settings.sw ? 'Sahani zimerudi kikapuni' : 'Items back in cart');
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(color: AppColors.navy, borderRadius: BorderRadius.circular(20)),
                child: Text(s.reorder, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 13)),
              ),
            ),
            const SizedBox(width: 8),
            GestureDetector(
              onTap: () => context.push('/tracking/${order.id}'),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(color: AppColors.orange, borderRadius: BorderRadius.circular(20)),
                child: Text(s.trackOrder, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 13)),
              ),
            ),
          ]),
        ]),
      ).animate().fadeIn(delay: (index * 60).ms).slideY(begin: 0.05, end: 0, duration: 350.ms),
    );
  }
}

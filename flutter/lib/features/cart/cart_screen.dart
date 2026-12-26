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

/// KIKAPU (Cart) — items with steppers + swipe-to-remove, promo, summary,
/// navy "Endelea Kulipa". Empty state = plate + kitupu copy.
class CartScreen extends ConsumerStatefulWidget {
  const CartScreen({super.key});
  @override
  ConsumerState<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends ConsumerState<CartScreen> {
  final _promoCtrl = TextEditingController();
  @override
  void dispose() {
    _promoCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final items = ref.watch(cartProvider);
    final totals = ref.watch(cartTotalsProvider);
    final promo = ref.watch(promoProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(s.cart, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900)),
      ),
      body: items.isEmpty
          ? Center(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              const Icon(Icons.dinner_dining_rounded, size: 72, color: AppColors.orange),
              const SizedBox(height: 16),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 40),
                child: Text(s.emptyCart, textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, height: 1.4))),
              const SizedBox(height: 20),
              ElevatedButton(onPressed: () => context.go('/menu'), child: Text(s.openMenu)),
            ]))
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 104),
              children: [
                for (final it in items) _CartRow(item: it),
                const SizedBox(height: 16),
                // Promo
                Row(children: [
                  Expanded(child: TextField(
                    controller: _promoCtrl,
                    textCapitalization: TextCapitalization.characters,
                    decoration: InputDecoration(hintText: s.promoHint),
                    onChanged: (v) => ref.read(promoProvider.notifier).state = v,
                  )),
                  const SizedBox(width: 10),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(minimumSize: const Size(0, 50),
                      padding: const EdgeInsets.symmetric(horizontal: 20)),
                    onPressed: () {
                      HapticFeedback.selectionClick();
                      ref.read(promoProvider.notifier).state = _promoCtrl.text;
                    },
                    child: Text(settings.sw ? 'Tumia' : 'Apply')),
                ]),
                if (promo.trim().isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      totals.discount > 0
                          ? (settings.sw ? 'Umepunguziwa ${tsh(totals.discount)}' : 'Discount applied')
                          : (settings.sw ? 'Msimbo huu haupo. Angalia herufi zake.' : 'Invalid code.'),
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700,
                        color: totals.discount > 0 ? AppColors.green : AppColors.orangePressed))),
                const SizedBox(height: 20),
                // Summary
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: AppColors.white,
                    borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
                  child: Column(children: [
                    _row(s.subtotal, tsh(totals.subtotal)),
                    _row(s.delivery, tsh(totals.delivery)),
                    if (totals.discount > 0) _row(s.discount, '−${tsh(totals.discount)}', green: true),
                    const Divider(height: 20),
                    Row(children: [
                      Expanded(child: Text(s.grandTotal,
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900))),
                      PriceText(totals.total, size: 22),
                    ]),
                  ]),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.navy),
                    onPressed: () => context.push('/checkout'),
                    child: Text(s.checkout),
                  ),
                ),
              ],
            ),
    );
  }

  Widget _row(String k, String v, {bool green = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(children: [
          Expanded(child: Text(k, style: const TextStyle(fontSize: 14))),
          Text(v, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700,
            color: green ? AppColors.green : AppColors.navy)),
        ]),
      );
}

class _CartRow extends ConsumerWidget {
  final CartItem item;
  const _CartRow({required this.item});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final dish = ref.watch(dishByIdProvider(item.dishId));
    if (dish == null) return const SizedBox.shrink();
    final repo = ref.watch(menuRepoProvider);
    var unit = dish.price;
    if (item.variation.isNotEmpty) {
      for (final v in dish.variations) {
        if (v.label == item.variation) unit = v.price;
      }
    }
    for (final a in item.addonIds) {
      unit += repo.addons[a]?.price ?? 0;
    }
    return Dismissible(
      key: ValueKey(item.key),
      direction: DismissDirection.endToStart,
      background: Container(
        alignment: Alignment.centerRight, padding: const EdgeInsets.only(right: 20),
        decoration: BoxDecoration(color: AppColors.orangePressed,
          borderRadius: BorderRadius.circular(AppRadius.card)),
        child: const Icon(Icons.delete_rounded, color: Colors.white)),
      onDismissed: (_) {
        ref.read(cartProvider.notifier).remove(item.key);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(settings.sw ? 'Imeondolewa kikapuni' : 'Removed from cart'),
          action: SnackBarAction(
            label: settings.sw ? 'Rudia' : 'Undo',
            textColor: AppColors.yellow,
            onPressed: () => ref.read(cartProvider.notifier).add(item)),
          behavior: SnackBarBehavior.floating,
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 96),
          duration: const Duration(seconds: 4),
        ));
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: AppColors.white,
          borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
        child: Row(children: [
          ClipRRect(borderRadius: BorderRadius.circular(16),
            child: DishImage(dish: dish, width: 64, height: 64)),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(dish.nameFor(settings.sw),
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              maxLines: 1, overflow: TextOverflow.ellipsis),
            if (item.variation.isNotEmpty)
              Text(item.variation, style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
            if (item.addonIds.isNotEmpty)
              Text('+ ${item.addonIds.map((a) => repo.addons[a]?.nameFor(settings.sw) ?? a).join(', ')}',
                style: const TextStyle(fontSize: 11, color: AppColors.navy40),
                maxLines: 1, overflow: TextOverflow.ellipsis),
            const SizedBox(height: 6),
            Row(children: [
              QtyStepper(qty: item.qty, compact: true,
                onChanged: (q) => ref.read(cartProvider.notifier).setQty(item.key, q)),
              const Spacer(),
              PriceText(unit * item.qty, size: 15),
            ]),
          ])),
        ]),
      ).animate().fadeIn(duration: 300.ms),
    );
  }
}

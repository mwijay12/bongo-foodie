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
import '../../core/widgets/dar_map.dart';
import '../../core/widgets/skyline.dart';
import '../../data/models/models.dart';

/// CHECKOUT — address/zone, delivery speed, payment radios
/// (M-Pesa, Airtel Money, Mixx by Yas, Kadi, Fedha Taslimu), note,
/// place order → confetti success "Oda #BF-2381 Imepokelewa! 🎉".
/// Firestore pay mapping: M-Pesa/Airtel/Mixx/Kadi → "lipa", cash → "cash"
/// (firestore.rules only allows cash|lipa).
class CheckoutScreen extends ConsumerStatefulWidget {
  const CheckoutScreen({super.key});
  @override
  ConsumerState<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends ConsumerState<CheckoutScreen> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _landmark = TextEditingController();
  final _note = TextEditingController();
  bool _placing = false;
  bool _done = false;
  String _orderId = '';

  static const _payments = [
    ('M-Pesa', Icons.phone_android_rounded, 'lipa'),
    ('Airtel Money', Icons.smartphone_rounded, 'lipa'),
    ('Mixx by Yas', Icons.wallet_rounded, 'lipa'),
    ('Kadi', Icons.credit_card_rounded, 'lipa'),
    ('Fedha Taslimu', Icons.money_rounded, 'cash'),
  ];
  static const _speeds = [
    ('haraka', 'Haraka 30dk', 'TSh 3,000'),
    ('kawaida', 'Kawaida 60dk', 'TSh 2,000'),
    ('chukua', 'Kuchukua Kariakoo', 'bure'),
  ];

  @override
  void dispose() {
    _name.dispose(); _phone.dispose(); _landmark.dispose(); _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final draft = ref.watch(checkoutProvider);
    final totals = ref.watch(cartTotalsProvider);
    final areas = ref.watch(areasProvider);
    final shop = ref.watch(shopSettingsProvider).value ?? const ShopSettings();
    final selArea = areas.where((a) => a.id == draft.areaId).firstOrNull ??
        (areas.isEmpty ? null : areas.first);

    if (_done) return _success(context, ref);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text(settings.sw ? 'Malizia oda' : 'Checkout',
          style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          Text(s.address, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          // Zone picker
          DropdownButtonFormField<String>(
            value: draft.areaId,
            decoration: InputDecoration(labelText: s.zone),
            items: [
              for (final a in areas)
                DropdownMenuItem(value: a.id,
                  child: Text('${a.name} · ${a.district} · km ${a.km.toStringAsFixed(1)}')),
            ],
            onChanged: (v) => ref.read(checkoutProvider.notifier).state =
                draft.copyWith(areaId: v ?? draft.areaId),
          ),
          const SizedBox(height: 12),
          if (selArea != null)
            DarMapPicker(
              lat: selArea.lat, lng: selArea.lng, height: 220,
              title: settings.sw ? 'Chagua eneo lako' : 'Pick your area',
              loadingHint: settings.sw ? 'Ramani inapakiwa…' : 'Loading map…',
              onPick: (lat, lng) {
                final a = _nearestArea(areas, lat, lng);
                if (a != null) {
                  HapticFeedback.selectionClick();
                  ref.read(checkoutProvider.notifier).state =
                      draft.copyWith(areaId: a.id);
                  showBongoToast(context,
                    settings.sw ? 'Eneo: ${a.name} · km ${a.km.toStringAsFixed(1)}'
                                : 'Area: ${a.name} · km ${a.km.toStringAsFixed(1)}');
                }
              },
            ).animate().fadeIn(duration: 450.ms).slideY(begin: 0.05, end: 0, duration: 450.ms),
          if (selArea != null) ...[
            const SizedBox(height: 8),
            Text(settings.sw
                ? 'Gusa ramani mahali ulipo — tutachagua eneo lililo karibu.'
                : 'Tap the map where you are — we pick the nearest area.',
              style: const TextStyle(fontSize: 12.5, color: AppColors.navy40)),
          ],
          const SizedBox(height: 12),
          TextField(controller: _name, decoration: InputDecoration(labelText: s.name)),
          const SizedBox(height: 12),
          TextField(controller: _phone, keyboardType: TextInputType.phone,
            decoration: InputDecoration(labelText: s.phone, hintText: '07XX XXX XXX')),
          const SizedBox(height: 12),
          TextField(controller: _landmark,
            decoration: InputDecoration(labelText: s.landmark,
              hintText: settings.sw ? 'Jina la mtaa, nyumba, au alama' : 'Street, house, or landmark')),
          const SizedBox(height: 20),
          Text(s.deliverySpeed, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          for (final (id, label, fee) in _speeds)
            RadioListTile<String>(
              value: id, groupValue: draft.deliveryMode,
              title: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
              secondary: Text(fee, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.orange)),
              onChanged: (v) => ref.read(checkoutProvider.notifier).state =
                  draft.copyWith(deliveryMode: v ?? id),
            ),
          const SizedBox(height: 16),
          Text(s.paymentMethod, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          for (final (label, icon, _) in _payments)
            RadioListTile<String>(
              value: label, groupValue: draft.payLabel,
              title: Row(children: [
                Icon(icon, size: 22, color: AppColors.navy),
                const SizedBox(width: 10),
                Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
              ]),
              onChanged: (v) => ref.read(checkoutProvider.notifier).state =
                  draft.copyWith(payLabel: v ?? label),
            ),
          const SizedBox(height: 16),
          TextField(controller: _note, maxLines: 2,
            decoration: InputDecoration(labelText: s.orderNote)),
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: AppColors.white,
              borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
            child: Row(children: [
              Expanded(child: Text(s.grandTotal,
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900))),
              PriceText(totals.total, size: 20),
            ]),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _placing ? null : () => _place(ref, shop),
              child: _placing
                  ? const SizedBox(width: 22, height: 22,
                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5))
                  : Text('${s.placeOrder} · ${tsh(totals.total)}'),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _place(WidgetRef ref, ShopSettings shop) async {
    final s = ref.read(stringsProvider);
    final draft = ref.read(checkoutProvider);
    final phone = normalizePhone(_phone.text);
    if (!validName(_name.text)) {
      showBongoToast(context, s.sw ? 'Andika jina lako.' : 'Enter your name.');
      return;
    }
    if (phone == null) {
      showBongoToast(context, s.sw ? 'Andika namba ya Tanzania, mfano 0712 345 678.' : 'Enter a Tanzanian number.');
      return;
    }
    if (!validLandmark(_landmark.text)) {
      showBongoToast(context, s.sw ? 'Andika mahali kwa herufi 6 au zaidi.' : 'Landmark needs 6+ characters.');
      return;
    }
    setState(() => _placing = true);
    HapticFeedback.mediumImpact();
    final payRule = draft.payLabel == 'Fedha Taslimu' ? 'cash' : 'lipa';
    final order = await ref.read(orderRepoProvider).placeOrder(
          items: ref.read(cartProvider),
          totals: ref.read(cartTotalsProvider),
          promo: ref.read(promoProvider),
          areaId: draft.areaId,
          slot: null,
          pay: payRule,
          payLabel: draft.payLabel,
          name: _name.text.trim(),
          phone: phone,
          landmark: _landmark.text.trim(),
          deliveryMode: draft.deliveryMode,
        );
    ref.read(ordersProvider.notifier).add(order);
    ref.read(cartProvider.notifier).clear();
    ref.read(promoProvider.notifier).state = '';
    ref.read(settingsProvider.notifier).addPoints(50);
    setState(() {
      _placing = false;
      _done = true;
      _orderId = order.id;
    });
  }

  Widget _success(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: Stack(children: [
        // Confetti
        Positioned.fill(child: CustomPaint(painter: ConfettiPainter(0.9))),
        SafeArea(child: Center(child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            const Icon(Icons.celebration_rounded, size: 80, color: AppColors.yellow)
                .animate().scale(begin: const Offset(0, 0), end: const Offset(1, 1),
                  duration: 600.ms, curve: Curves.easeOutBack),
            const SizedBox(height: 16),
            Text('Oda #$_orderId ${s.orderReceived}',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            Text(swahiliClockAt(DateTime.now().millisecondsSinceEpoch + 45 * 60000, sw: ref.watch(settingsProvider).sw),
              style: const TextStyle(color: Colors.white70, fontSize: 15)),
            const SizedBox(height: 28),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => context.go('/tracking/$_orderId'),
                child: Text(s.trackOrder)),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white)),
                onPressed: () => context.go('/home'),
                child: Text(s.home)),
            ),
          ]),
        ))),
        Positioned(bottom: 0, left: 0, right: 0,
          child: AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.7), height: 70)),
      ]),
    );
  }
}


/// Nearest delivery area to a tapped map point (approx. km² distance).
DeliveryArea? _nearestArea(List<DeliveryArea> areas, double lat, double lng) {
  DeliveryArea? best;
  var bd = 1e18;
  for (final a in areas) {
    final dLat = (a.lat - lat) * 111.0;
    final dLng = (a.lng - lng) * 111.0;
    final d = dLat * dLat + dLng * dLng;
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best;
}

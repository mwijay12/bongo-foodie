import 'dart:math' as math;

import 'package:flutter/material.dart' hide DayPeriod;
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/swahili_time.dart';
import '../../core/widgets/common.dart';
import '../../data/models/models.dart';

/// ORDER TRACKING — vertical stepper Mapokezi ✓ → Jiko 🔥 (ring progress,
/// "Mama Asha anapika…") → Njiani 🛵 (map polyline) → Imefika 🎉.
/// Rider card with call + WhatsApp (url_launcher). ETA in Swahili time.
class TrackingScreen extends ConsumerWidget {
  final String orderId;
  const TrackingScreen({super.key, required this.orderId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final orders = ref.watch(ordersProvider);
    final order = orders.where((o) => o.id == orderId).firstOrNull;
    if (order == null) {
      return Scaffold(appBar: AppBar(),
        body: Center(child: Text(settings.sw ? 'Hatukuipata oda hii.' : 'Order not found.')));
    }
    final repo = ref.watch(orderRepoProvider);
    final area = ref.watch(menuRepoProvider).areaById(order.areaId);
    final firstChef = order.lines.isNotEmpty
        ? ref.watch(chefByIdProvider(ref.watch(menuRepoProvider).dishById(order.lines.first.id)?.chefId ?? 'asha'))
        : null;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text('Oda #$orderId', style: const TextStyle(fontWeight: FontWeight.w900))),
      body: StreamBuilder<OrderProgress>(
        stream: repo.watchProgress(order),
        initialData: null,
        builder: (_, snap) {
          final p = snap.data;
          final stageIdx = switch (p?.stage) {
            OrderStage.saved => 0, OrderStage.scheduled => 0,
            OrderStage.cooking => 1, OrderStage.road => 2,
            OrderStage.due => 2, OrderStage.received => 3,
            OrderStage.cancelled => -1, null => 0,
          };
          final eta = p?.eta ?? DateTime.now().millisecondsSinceEpoch + 45 * 60000;
          return ListView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
            children: [
              // ETA card
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [AppColors.navy, Color(0xFF1B2F4A)]),
                  borderRadius: BorderRadius.circular(AppRadius.card)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${s.etaArrives} ${swahiliClockAt(eta, sw: settings.sw)}',
                    style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
                  Text('${area?.name ?? ''} · ${order.payLabel} · ${tsh(order.totals.total)}',
                    style: const TextStyle(color: Colors.white70, fontSize: 13)),
                ]),
              ),
              const SizedBox(height: 20),
              // Map polyline (Njiani)
              Container(
                height: 150,
                decoration: BoxDecoration(color: AppColors.white,
                  borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppRadius.card),
                  child: CustomPaint(painter: _RoutePainter(progress: p?.road ?? 0))),
              ),
              const SizedBox(height: 20),
              // Vertical stepper
              _step(s.stageReceived, '✓', stageIdx >= 0, done: stageIdx > 0),
              _step(s.stageCooking,
                  '${firstChef?.name ?? 'Mpishi'} ${s.cookingNow}',
                  stageIdx >= 1, done: stageIdx > 1, ring: stageIdx == 1 ? (p?.road ?? 0) : null),
              _step(s.stageRoad, '${area?.name ?? ''}', stageIdx >= 2, done: stageIdx > 2),
              _step(s.stageDelivered, '', stageIdx >= 3, done: stageIdx >= 3),
              const SizedBox(height: 20),
              // Rider card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: AppColors.white,
                  borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
                child: Row(children: [
                  const CircleAvatar(radius: 26, backgroundColor: AppColors.cream,
                    child: const Icon(Icons.two_wheeler_rounded, color: AppColors.navy, size: 26)),
                  const SizedBox(width: 12),
                  const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Dereva wa Bongo', style: TextStyle(fontWeight: FontWeight.w800)),
                    Text('★ 4.9 · Bajaji', style: TextStyle(fontSize: 12, color: AppColors.navy40)),
                  ])),
                  _actionBtn(Icons.call_rounded, s.call, () async {
                    await launchUrl(Uri.parse('tel:+255790942616'));
                  }),
                  const SizedBox(width: 8),
                  _actionBtn(Icons.chat_rounded, s.whatsapp, () async {
                    await launchUrl(Uri.parse('https://wa.me/255790942616'));
                  }),
                ]),
              ),
              const SizedBox(height: 16),
              // Items
              for (final l in order.lines)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(children: [
                    Expanded(child: Text('${l.qty} × ${settings.sw ? l.name : l.nameEn}',
                      style: const TextStyle(fontWeight: FontWeight.w600))),
                    Text(tsh(l.unit * l.qty), style: const TextStyle(fontWeight: FontWeight.w800)),
                  ]),
                ),
              const SizedBox(height: 20),
              if (!order.isReceived && !order.isCancelled)
                Row(children: [
                  Expanded(child: OutlinedButton(
                    onPressed: () async {
                      HapticFeedback.mediumImpact();
                      await repo.markReceived(order);
                      ref.read(ordersProvider.notifier).refresh();
                    },
                    child: Text(settings.sw ? 'Nimepokea' : 'Received'))),
                  const SizedBox(width: 12),
                  Expanded(child: OutlinedButton(
                    onPressed: () async {
                      await repo.cancel(order);
                      ref.read(ordersProvider.notifier).refresh();
                      if (context.mounted) context.pop();
                    },
                    child: Text(s.cancel))),
                ]),
            ],
          );
        },
      ),
    );
  }

  Widget _step(String label, String sub, bool active, {bool done = false, double? ring}) {
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Column(children: [
        Container(
          width: 44, height: 44,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: done ? AppColors.green : active ? AppColors.orange : AppColors.navy08,
            border: ring != null ? Border.all(color: AppColors.orange, width: 3) : null),
          child: Center(child: Text(done ? '✓' : '●',
            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900))),
        ),
        Container(width: 3, height: 36, color: done ? AppColors.green : AppColors.navy08),
      ]),
      const SizedBox(width: 14),
      Expanded(child: Padding(
        padding: const EdgeInsets.only(top: 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: TextStyle(fontSize: 16,
            fontWeight: FontWeight.w800, color: active ? AppColors.navy : AppColors.navy40)),
          Text(sub, style: const TextStyle(fontSize: 13, color: AppColors.navy40)),
        ]),
      )),
    ]).animate().fadeIn(duration: 400.ms);
  }

  Widget _actionBtn(IconData icon, String label, VoidCallback fn) => GestureDetector(
        onTap: fn,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          decoration: BoxDecoration(color: AppColors.cream, borderRadius: BorderRadius.circular(16)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, size: 16, color: AppColors.navy),
            const SizedBox(width: 5),
            Text(label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
          ]),
        ),
      );
}

/// Simple route polyline with a moving rider dot (CustomPainter).
class _RoutePainter extends CustomPainter {
  final double progress;
  _RoutePainter({required this.progress});
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(size.width * 0.08, size.height * 0.8)
      ..cubicTo(size.width * 0.3, size.height * 0.2, size.width * 0.55, size.height * 0.85,
          size.width * 0.92, size.height * 0.25);
    canvas.drawPath(path, Paint()
      ..color = AppColors.navy08..strokeWidth = 5..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round);
    final metrics = path.computeMetrics().first;
    final drawn = metrics.extractPath(0, metrics.length * progress.clamp(0, 1));
    canvas.drawPath(drawn, Paint()
      ..color = AppColors.orange..strokeWidth = 5..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round);
    final pos = metrics.getTangentForOffset(metrics.length * progress.clamp(0, 1))?.position
        ?? Offset(size.width * 0.08, size.height * 0.8);
    canvas.drawCircle(Offset(size.width * 0.08, size.height * 0.8), 8,
      Paint()..color = AppColors.navy);
    canvas.drawCircle(pos, 10, Paint()..color = AppColors.orange);
    canvas.drawCircle(pos, 4, Paint()..color = Colors.white);
    canvas.drawCircle(Offset(size.width * 0.92, size.height * 0.25), 8,
      Paint()..color = AppColors.green);
  }

  @override
  bool shouldRepaint(covariant _RoutePainter old) => old.progress != progress;
}

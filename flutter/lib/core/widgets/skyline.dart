import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Dar es Salaam skyline silhouette (orange buildings + dhow) — the recurring
/// brand element. Pure CustomPainter, no assets needed. The dhow crosses
/// slowly when [animateDhow] is true (splash + story footer).
class SkylinePainter extends CustomPainter {
  final Color color;
  final double dhowProgress; // 0..1 across the sky
  final bool showDhow;
  SkylinePainter({required this.color, this.dhowProgress = 0.5, this.showDhow = true});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    final w = size.width, h = size.height;
    // Buildings (deterministic pseudo-random heights, like web towers).
    final rand = math.Random(42);
    var x = 0.0;
    final base = h * 0.98;
    while (x < w) {
      final bw = w * (0.05 + rand.nextDouble() * 0.07);
      final bh = h * (0.25 + rand.nextDouble() * 0.55);
      canvas.drawRect(Rect.fromLTWH(x, base - bh, bw, bh), paint);
      // antenna on some towers
      if (rand.nextDouble() > 0.6) {
        canvas.drawRect(Rect.fromLTWH(x + bw / 2 - 1, base - bh - h * 0.08, 2, h * 0.08), paint);
      }
      x += bw + w * 0.012;
    }
    // Sea line
    canvas.drawRect(Rect.fromLTWH(0, base, w, h - base), paint);
    // Dhow: hull + triangular sail
    if (showDhow) {
      final dx = w * dhowProgress;
      final dy = h * 0.32;
      final sail = Path()
        ..moveTo(dx, dy)
        ..lineTo(dx + w * 0.09, dy)
        ..lineTo(dx + w * 0.012, dy - h * 0.22)
        ..close();
      canvas.drawPath(sail, paint);
      final hull = Path()
        ..moveTo(dx - w * 0.03, dy + h * 0.02)
        ..lineTo(dx + w * 0.12, dy + h * 0.02)
        ..lineTo(dx + w * 0.09, dy + h * 0.06)
        ..lineTo(dx, dy + h * 0.06)
        ..close();
      canvas.drawPath(hull, paint);
    }
  }

  @override
  bool shouldRepaint(covariant SkylinePainter old) =>
      old.color != color || old.dhowProgress != dhowProgress || old.showDhow != showDhow;
}

/// Animated skyline with a slowly crossing dhow (driven by [controller]).
class AnimatedSkyline extends StatelessWidget {
  final Color color;
  final double height;
  final AnimationController? controller;
  const AnimatedSkyline({super.key, required this.color, this.height = 90, this.controller});

  @override
  Widget build(BuildContext context) {
    if (controller == null) {
      return SizedBox(height: height, child: CustomPaint(painter: SkylinePainter(color: color)));
    }
    return SizedBox(
      height: height,
      child: AnimatedBuilder(
        animation: controller!,
        builder: (_, __) => CustomPaint(
          painter: SkylinePainter(color: color, dhowProgress: controller!.value)),
      ),
    );
  }
}

/// Tiny animated stars for the Usiku sky (CustomPainter + twinkle).
class StarsPainter extends CustomPainter {
  final double twinkle; // 0..1 phase
  StarsPainter(this.twinkle);
  @override
  void paint(Canvas canvas, Size size) {
    final rand = math.Random(7);
    for (var i = 0; i < 40; i++) {
      final x = rand.nextDouble() * size.width;
      final y = rand.nextDouble() * size.height * 0.7;
      final r = 1 + rand.nextDouble() * 1.6;
      final a = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(twinkle * math.pi * 2 + i));
      canvas.drawCircle(Offset(x, y), r, Paint()..color = Colors.white.withValues(alpha: a));
    }
  }

  @override
  bool shouldRepaint(covariant StarsPainter old) => old.twinkle != twinkle;
}

/// Steam wisps rising from a plate (CustomPainter sine curves, animated).
class SteamPainter extends CustomPainter {
  final double phase; // 0..1 loop
  SteamPainter(this.phase);
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.55)
      ..strokeWidth = 2.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 3; i++) {
      final cx = size.width * (0.3 + i * 0.2);
      final path = Path();
      for (var t = 0.0; t <= 1.0; t += 0.05) {
        final y = size.height * (1 - t);
        final x = cx + math.sin((t + phase) * math.pi * 3 + i) * 6 * t;
        t == 0.0 ? path.moveTo(x, y) : path.lineTo(x, y);
      }
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(covariant SteamPainter old) => old.phase != phase;
}

/// Confetti burst (CustomPainter) for order success — no Lottie asset needed.
class ConfettiPainter extends CustomPainter {
  final double progress; // 0..1
  ConfettiPainter(this.progress);
  @override
  void paint(Canvas canvas, Size size) {
    final rand = math.Random(99);
    const colors = [Color(0xFFF97316), Color(0xFF2FA45C), Color(0xFFFFB703), Color(0xFF5FC8D8)];
    final cx = size.width / 2, cy = size.height * 0.35;
    for (var i = 0; i < 70; i++) {
      final angle = rand.nextDouble() * math.pi * 2;
      final dist = progress * size.width * (0.25 + rand.nextDouble() * 0.45);
      final x = cx + math.cos(angle) * dist;
      final y = cy + math.sin(angle) * dist + progress * progress * 120;
      final s = 3 + rand.nextDouble() * 5;
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(progress * 6 + i);
      canvas.drawRect(Rect.fromCenter(center: Offset.zero, width: s, height: s * 0.6),
          Paint()..color = colors[i % colors.length].withValues(alpha: 1 - progress));
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant ConfettiPainter old) => old.progress != progress;
}

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';
import '../../data/repositories/repositories.dart';

/// SPLASH — full navy, radial spotlight, floating plate + steam,
/// letter-by-letter wordmark (two "o"s orange & green, bouncing),
/// dhow crossing the skyline, auto-enter after 3s.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});
  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _dhow;
  late final AnimationController _steam;

  @override
  void initState() {
    super.initState();
    _dhow = AnimationController(vsync: this, duration: const Duration(seconds: 14))
      ..repeat();
    _steam = AnimationController(vsync: this, duration: const Duration(seconds: 2))
      ..repeat();
    Future<void>.delayed(const Duration(milliseconds: 2500), () {
      if (mounted) context.go(LocalStore.onboarded ? '/home' : '/onboarding');
    });
  }

  @override
  void dispose() {
    _dhow.dispose();
    _steam.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: Stack(children: [
        // Radial spotlight
        Container(
          decoration: const BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(0, -0.25), radius: 0.85,
              colors: [Color(0xFF1B2F4A), AppColors.navy])),
        ),
        SafeArea(
          child: Column(children: [
            const Spacer(),
            // Floating plate + steam
            SizedBox(
              width: 220, height: 220,
              child: Stack(alignment: Alignment.center, children: [
                AnimatedBuilder(
                  animation: _steam,
                  builder: (_, __) => Positioned(
                    top: -6, child: SizedBox(width: 90, height: 60,
                      child: CustomPaint(painter: SteamPainter(_steam.value)))),
                ),
                Container(
                  width: 200, height: 200,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle, color: AppColors.white,
                    boxShadow: [BoxShadow(color: AppColors.orange.withValues(alpha: 0.25),
                      blurRadius: 40, spreadRadius: 6)]),
                  child: ClipOval(
                    child: Image.asset('assets/plates/pilau.webp', fit: BoxFit.cover)),
                ).animate().slideY(begin: -0.04, end: 0.04, duration: 1600.ms)
                    .then().slideY(begin: 0.04, end: -0.04, duration: 1600.ms),
              ]),
            ),
            const SizedBox(height: 28),
            // Wordmark letter-by-letter
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              for (var i = 0; i < 'bongofoodie'.length; i++)
                _letter('bongofoodie'[i], i),
            ]),
            const SizedBox(height: 10),
            const Text('Ladha ya Bongo, mkoani kwako.',
              style: TextStyle(color: Colors.white70, fontSize: 15, fontWeight: FontWeight.w600)),
            const Spacer(),
            // Enter pill
            GestureDetector(
              onTap: () => context.go(LocalStore.onboarded ? '/home' : '/onboarding'),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 16),
                decoration: BoxDecoration(
                  color: AppColors.orange, borderRadius: BorderRadius.circular(AppRadius.pill),
                  boxShadow: [orangeGlow()]),
                child: const Text('Bofya Kula',
                  style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800)),
              ),
            ).animate().fadeIn(delay: 900.ms).slideY(begin: 0.3, end: 0, duration: 500.ms),
            const SizedBox(height: 24),
            // Skyline + dhow
            AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.85),
              height: 110, controller: _dhow),
          ]),
        ),
      ]),
    );
  }

  Widget _letter(String ch, int i) {
    // The two "o"s of "foodie" (indices 5 and 6) — orange & green, bouncing.
    Color color = Colors.white;
    if (i == 5) color = AppColors.orange;
    if (i == 6) color = AppColors.green;
    final style = TextStyle(fontSize: 34, fontWeight: FontWeight.w900, color: color);
    final w = Text(ch, style: style);
    if (i == 5 || i == 6) {
      return w.animate(delay: (500 + i * 90).ms)
          .slideY(begin: -0.8, end: 0, duration: 450.ms, curve: Curves.bounceOut);
    }
    return w.animate(delay: (i * 70).ms)
        .slideY(begin: -0.6, end: 0, duration: 400.ms, curve: Curves.easeOutCubic)
        .fadeIn(duration: 200.ms);
  }
}

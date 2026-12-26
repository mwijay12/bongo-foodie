import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';
import '../../data/repositories/repositories.dart';

/// SPLASH — animated Waves shader background (deep red-brown → terracotta
/// → amber → cream flow, spotlight follows your finger), floating plate +
/// steam, letter-by-letter wordmark, dhow skyline, auto-enter.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});
  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  late final AnimationController _dhow;
  late final AnimationController _steam;
  late final AnimationController _wavesTick;
  final Stopwatch _clock = Stopwatch();
  ui.FragmentShader? _waves;
  Offset _pointer = Offset.zero;
  double _presence = 0;
  bool _dragging = false;

  @override
  void initState() {
    super.initState();
    _dhow = AnimationController(vsync: this, duration: const Duration(seconds: 14))
      ..repeat();
    _steam = AnimationController(vsync: this, duration: const Duration(seconds: 2))
      ..repeat();
    _wavesTick = AnimationController(vsync: this, duration: const Duration(hours: 1))
      ..repeat();
    _clock.start();
    _loadWaves();
    Future<void>.delayed(const Duration(milliseconds: 2500), () {
      if (mounted) context.go(LocalStore.onboarded ? '/home' : '/onboarding');
    });
  }

  Future<void> _loadWaves() async {
    try {
      final program = await ui.FragmentProgram.fromAsset('assets/shaders/waves.frag');
      if (!mounted) return;
      setState(() => _waves = program.fragmentShader());
    } catch (_) {/* shader unavailable — navy gradient fallback stays */}
  }

  void _setPointer(Offset local, Size screen) {
    _pointer = Offset(
      (2 * local.dx / screen.width - 1).clamp(-1.0, 1.0),
      (1 - 2 * local.dy / screen.height).clamp(-1.0, 1.0),
    );
  }

  @override
  void dispose() {
    _dhow.dispose();
    _steam.dispose();
    _wavesTick.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.navy,
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onPanDown: (d) {
          _dragging = true;
          _setPointer(d.localPosition, MediaQuery.sizeOf(context));
        },
        onPanUpdate: (d) => _setPointer(d.localPosition, MediaQuery.sizeOf(context)),
        onPanEnd: (_) => _dragging = false,
        onPanCancel: () => _dragging = false,
        child: Stack(children: [
        // Radial spotlight
        Container(
          decoration: const BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(0, -0.25), radius: 0.85,
              colors: [Color(0xFF1B2F4A), AppColors.navy])),
        ),
        // Animated "Waves" shader background (navy gradient stays as fallback)
        if (_waves != null)
          AnimatedBuilder(
            animation: _wavesTick,
            builder: (_, __) {
              _presence += ((_dragging ? 1.0 : 0.0) - _presence) * 0.18;
              return Positioned.fill(
                child: CustomPaint(
                  painter: _WavesPainter(
                    _waves!, _clock.elapsedMilliseconds / 1000, _pointer, _presence),
                ),
              );
            },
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
      ),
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


/// Paints the Waves fragment shader full-screen on the splash.
class _WavesPainter extends CustomPainter {
  final ui.FragmentShader shader;
  final double seconds;
  final Offset pointer;
  final double presence;
  const _WavesPainter(this.shader, this.seconds, this.pointer, this.presence);

  @override
  void paint(Canvas canvas, Size size) {
    // Uniforms packed in declaration order:
    // u_scene, u_shape, u_surface, u_finish, u_transform, u_space, u_cursor.
    final v = <double>[
      size.width, size.height, seconds * 0.57, 4,
      1.26, 0.35, 0.28, 0,
      1.82, 1.0, 0.0, 1.0,
      0.0, 0.0, 0.0, 0.04,
      1.0, 0.0, 0.0, 0.0,
      0, 0, pointer.dx, pointer.dy,
      presence, 4.0, 1.0, 0.19,
    ];
    for (var i = 0; i < v.length; i++) {
      shader.setFloat(i, v[i]);
    }
    canvas.drawRect(Offset.zero & size, Paint()..shader = shader);
  }

  @override
  bool shouldRepaint(covariant _WavesPainter old) =>
      old.seconds != seconds || old.pointer != pointer || old.presence != presence;
}

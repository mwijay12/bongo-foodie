import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';
import '../../data/repositories/repositories.dart';

/// ONBOARDING — 3 slides, skip, cream bg, skyline footer, orange "Anza".
class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});
  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  final _page = PageController();
  int _i = 0;

  static const _slides = [
    (Icons.dinner_dining_rounded, 'Vyakula vya Dar kwa saa yako',
     'Menyu inabadilika na saa ya Kiswahili — asubuhi, mchana, jioni, usiku.'),
    (Icons.soup_kitchen_rounded, 'Mpishi wanaojulikana',
     'Mama Asha, Mzee Juma na Chef Neema — ladha ya Kariakoo nyumbani kwako.'),
    (Icons.two_wheeler_rounded, 'Usafiri haraka',
     'Kutoka jikoni Kijitonyama hadi mlango wako, kwa dakika zinazohesabika.'),
  ];

  void _finish() {
    LocalStore.setOnboarded();
    context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    return Scaffold(
      backgroundColor: AppColors.sky,
      body: SafeArea(
        child: Column(children: [
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(onPressed: _finish, child: Text(s.skip)),
          ),
          Expanded(
            child: PageView.builder(
              controller: _page,
              itemCount: _slides.length,
              onPageChanged: (i) => setState(() => _i = i),
              itemBuilder: (_, i) {
                final (icon, title, body) = _slides[i];
                return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 32),
                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    Icon(icon, size: 84, color: AppColors.orange)
                        .animate().scale(begin: const Offset(0.6, 0.6), end: const Offset(1, 1), duration: 500.ms, curve: Curves.easeOutBack),
                    const SizedBox(height: 24),
                    Text(title, textAlign: TextAlign.center,
                      style: displayStyle(size: 30)),
                    const SizedBox(height: 12),
                    Text(body, textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 16, color: AppColors.navy40)),
                  ]),
                );
              },
            ),
          ),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (var i = 0; i < _slides.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                margin: const EdgeInsets.symmetric(horizontal: 4),
                width: _i == i ? 26 : 8, height: 8,
                decoration: BoxDecoration(
                  color: _i == i ? AppColors.orange : AppColors.navy08,
                  borderRadius: BorderRadius.circular(4)),
              ),
          ]),
          const SizedBox(height: 20),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () {
                  if (_i < _slides.length - 1) {
                    _page.nextPage(duration: const Duration(milliseconds: 350),
                      curve: Curves.easeOutCubic);
                  } else {
                    _finish();
                  }
                },
                child: Text(_i < _slides.length - 1 ? s.next : s.start),
              ),
            ),
          ),
          const SizedBox(height: 16),
          AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.5), height: 70),
        ]),
      ),
    );
  }
}

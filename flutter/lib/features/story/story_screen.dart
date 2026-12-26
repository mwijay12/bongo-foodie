import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/widgets/skyline.dart';

/// DAR YETU (Our Story) — scroll storytelling: mission, timeline, team,
/// values chips, skyline illustration.
class StoryScreen extends ConsumerWidget {
  const StoryScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final sw = settings.sw;
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text(sw ? 'Dar yetu' : 'Our story',
          style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          Text(sw ? 'Jiji lina njaa.' : 'The city is hungry.',
            style: displayStyle(size: 40)),
          const SizedBox(height: 10),
          Text(sw
              ? 'Bongo ni jina la utani la Dar es Salaam, kutoka neno ubongo: akili unayohitaji kuishi hapa. Akili nayo inahitaji chakula — na chakula chetu kinapikwa Kijitonyama, wilaya ya Kinondoni.'
              : 'Bongo is the nickname for Dar es Salaam, from "ubongo" — the wit you need to live here. Wit needs food, and ours is cooked in Kijitonyama, Kinondoni.',
            style: const TextStyle(fontSize: 16, height: 1.55)),
          const SizedBox(height: 16),
          AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.85), height: 100),
          const SizedBox(height: 20),
          Text(sw ? 'Safari yetu' : 'Our journey', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          _timeline(sw ? '2019' : '2019', sw ? 'Jiko la kwanza Kariakoo' : 'First kitchen in Kariakoo'),
          _timeline(sw ? '2021' : '2021', sw ? 'Tunafika mikoa 5 ya Dar' : 'Delivering across 5 Dar districts'),
          _timeline(sw ? '2023' : '2023', sw ? 'Mpishi wa AI na ufuatiliaji wa moja kwa moja' : 'AI chef + live tracking'),
          _timeline(sw ? '2026' : '2026', sw ? 'App ya simu — jiji mfukoni' : 'Mobile app — the city in your pocket'),
          const SizedBox(height: 20),
          Text(sw ? 'Thamani zetu' : 'Our values', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final v in [sw ? 'Fresh kila siku' : 'Fresh every day',
              sw ? 'Kutoka Kariakoo' : 'From Kariakoo',
              sw ? 'Mapendo ya Kiswahili' : 'Swahili love',
              sw ? 'Bei za mtaa' : 'Street prices',
              sw ? 'Usafiri wa haraka' : 'Fast delivery'])
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                decoration: BoxDecoration(color: AppColors.white,
                  borderRadius: BorderRadius.circular(20), boxShadow: [cardShadow()]),
                child: Text(v, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              ),
          ]),
          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: AppColors.navy,
              borderRadius: BorderRadius.circular(AppRadius.card)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(sw ? 'Jiji limeshiba.' : 'The city is full.',
                style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900)),
              const SizedBox(height: 6),
              Text(sw ? 'Asante kwa kula na sisi.' : 'Thank you for eating with us.',
                style: const TextStyle(color: Colors.white70)),
              const SizedBox(height: 12),
              ElevatedButton(onPressed: () => context.go('/menu'),
                child: Text(sw ? 'Agiza sasa' : 'Order now')),
            ]),
          ),
        ],
      ),
    );
  }

  Widget _timeline(String year, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: AppColors.orange, borderRadius: BorderRadius.circular(14)),
            child: Text(year, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900))),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
        ]),
      ).animate().fadeIn(duration: 400.ms);
}

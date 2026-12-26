import 'dart:async';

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
import '../../core/widgets/skyline.dart';
import '../../data/models/models.dart';

/// Period → Material icon (used instead of emojis).
IconData _periodIcon(DayPeriod p) => switch (p) {
      DayPeriod.asubuhi => Icons.brightness_low_rounded,
      DayPeriod.mchana => Icons.brightness_high_rounded,
      DayPeriod.jioni => Icons.brightness_4_rounded,
      DayPeriod.usiku => Icons.nightlight_round,
    };

/// Wordmark span ("bongofoodie" — colored o's like the web logo).
TextSpan _wmSpan(String t, Color c) => TextSpan(text: t, style: TextStyle(color: c));

/// HOME — header + live Saa ya Kiswahili chip, search, period hero with
/// vertical time-rail dock, promo carousel, categories, trending, rewards,
/// chefs strip, navy story teaser.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});
  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  int _heroIdx = 0;
  int _promoIdx = 0;
  String _cat = 'zote';
  final _scroll = ScrollController();
  double _parallax = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() => setState(() => _parallax = _scroll.offset));
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final period = ref.watch(effectivePeriodProvider);
    final clock = ref.watch(clockProvider).value ?? darTime();
    final shop = ref.watch(shopSettingsProvider).value ?? const ShopSettings();
    final dishes = ref.watch(dishesProvider);
    final areas = ref.watch(areasProvider);
    final area = areas.where((a) => a.id == settings.areaId).firstOrNull;
    final periodDishes = dishes.where((d) => d.suits(period.id)).toList();
    final heroDish = periodDishes.isEmpty
        ? (dishes.isNotEmpty ? dishes.first : null)
        : periodDishes[_heroIdx.clamp(0, periodDishes.length - 1)];

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () async => ref.invalidate(menuLoadedProvider),
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.only(bottom: 104),
          children: [
            // ── Website-style navy top bar: logo + live Swahili clock + Zaidi ──
            Container(
              color: AppColors.navy,
              padding: const EdgeInsets.fromLTRB(20, 14, 8, 16),
              child: Row(children: [
                const Icon(Icons.restaurant_rounded, color: AppColors.orange, size: 20),
                const SizedBox(width: 6),
                Text.rich(
                  TextSpan(children: [
                    _wmSpan('b', Colors.white), _wmSpan('o', AppColors.orange),
                    _wmSpan('ng', Colors.white), _wmSpan('o', AppColors.roof),
                    _wmSpan('f', Colors.white), _wmSpan('oo', AppColors.turquoiseTop),
                    _wmSpan('die', Colors.white),
                  ]),
                  style: displayStyle(size: 25, color: Colors.white),
                ),
                const Spacer(),
                Container(width: 8, height: 8,
                  decoration: const BoxDecoration(color: AppColors.orange, shape: BoxShape.circle)),
                const SizedBox(width: 6),
                Text(swahiliClock(clock, sw: settings.sw),
                  style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w800)),
                GestureDetector(
                  onTap: () => context.push('/profile'),
                  child: Container(
                    width: 36, height: 36, margin: const EdgeInsets.only(left: 4),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.14), shape: BoxShape.circle),
                    child: const Icon(Icons.person_rounded, color: Colors.white, size: 20)),
                ),
                PopupMenuButton<String>(
                  color: AppColors.white,
                  icon: Text(settings.sw ? 'Zaidi' : 'More',
                    style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w800)),
                  onSelected: (v) {
                    if (v == 'story') context.push('/story');
                    if (v == 'chefs') context.push('/chefs');
                    if (v == 'fav') context.push('/favorites');
                    if (v == 'help') context.push('/help');
                    if (v == 'account') context.push('/profile');
                  },
                  itemBuilder: (_) => [
                    PopupMenuItem(value: 'account', child: Text(s.account)),
                    PopupMenuItem(value: 'story', child: Text(s.ourStory)),
                    PopupMenuItem(value: 'chefs', child: Text(s.ourChefs)),
                    PopupMenuItem(value: 'fav', child: Text(s.favorites)),
                    PopupMenuItem(value: 'help', child: Text(s.help)),
                  ],
                ),
              ]),
            ),
            // ── Header ──
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
              child: Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(s.greeting, style: displayStyle(size: 30)),
                    const SizedBox(height: 2),
                    Text(openStatus(clock, sw: settings.sw, openHour: shop.openHour, closeHour: shop.closeHour),
                      style: const TextStyle(color: AppColors.quiet, fontSize: 12, fontWeight: FontWeight.w700)),
                  ]),
                ),
                // Location chip
                GestureDetector(
                  onTap: () => _pickArea(context, ref),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(20),
                      boxShadow: [cardShadow()]),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.location_on_rounded, color: AppColors.orange, size: 16),
                      const SizedBox(width: 4),
                      Text(area?.name ?? 'Mikocheni',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const Icon(Icons.keyboard_arrow_down_rounded, size: 16),
                    ]),
                  ),
                ),
                const SizedBox(width: 8),
                // SW/EN toggle
                GestureDetector(
                  onTap: () => ref.read(settingsProvider.notifier).toggleLang(),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: settings.sw ? AppColors.orange : AppColors.white,
                      borderRadius: BorderRadius.circular(20), boxShadow: [cardShadow()]),
                    child: Text(settings.sw ? 'SW' : 'EN',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13,
                        color: settings.sw ? Colors.white : AppColors.navy)),
                  ),
                ),
              ]),
            ),
            // ── Search ──
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
              child: GestureDetector(
                onTap: () => context.go('/menu'),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
                  decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(20),
                    boxShadow: [cardShadow()]),
                  child: Row(children: [
                    Expanded(child: Text(s.searchHint,
                      style: const TextStyle(color: AppColors.navy40, fontSize: 15))),
                    const Icon(Icons.search_rounded, color: AppColors.navy),
                  ]),
                ),
              ),
            ),
            // ── HERO ──
            if (heroDish != null)
              _HeroCard(
                dish: heroDish, period: period, parallax: _parallax,
                dishesInPeriod: periodDishes, heroIdx: _heroIdx,
                onDot: (i) => setState(() => _heroIdx = i),
              ),
            // ── Promo carousel ──
            _PromoCarousel(idx: _promoIdx, onPage: (i) => setState(() => _promoIdx = i)),
            // ── Categories ──
            SectionHeader(title: s.categories),
            _CategoryRow(selected: _cat, onPick: (c) => setState(() => _cat = c)),
            // ── Trending ──
            SectionHeader(title: s.popular, actionLabel: s.viewAll,
              onAction: () => context.go('/menu')),
            _TrendingRow(dishes: dishes.where((d) => d.isPopular).toList()),
            // ── Rewards ──
            _RewardsCard(),
            // ── Chefs ──
            SectionHeader(title: s.ourChefs, actionLabel: s.viewAll,
              onAction: () => context.push('/chefs')),
            _ChefStrip(),
            // ── Story teaser (navy) ──
            _StoryTeaser(),
          ],
        ),
      ),
    );
  }

  void _pickArea(BuildContext context, WidgetRef ref) {
    final areas = ref.read(areasProvider);
    showModalBottomSheet<void>(
      context: context, isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: (_) => DraggableScrollableSheet(
        expand: false, initialChildSize: 0.7,
        builder: (_, ctrl) => ListView(
          controller: ctrl, padding: const EdgeInsets.all(20),
          children: [
            const Text('Chagua mtaa wako', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            for (final a in areas)
              ListTile(
                leading: const Icon(Icons.location_on_rounded, color: AppColors.orange),
                title: Text(a.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${a.district} · km ${a.km.toStringAsFixed(1)} · dakika ${a.rideMinutes}'),
                onTap: () {
                  ref.read(settingsProvider.notifier).setArea(a.id);
                  ref.read(checkoutProvider.notifier).state =
                      ref.read(checkoutProvider).copyWith(areaId: a.id);
                  Navigator.pop(context);
                },
              ),
          ],
        ),
      ),
    );
  }
}

/// ── HERO: sky gradient + floating plate + time-rail dock ───────────────────
class _HeroCard extends ConsumerWidget {
  final Dish dish;
  final DayPeriod period;
  final double parallax;
  final List<Dish> dishesInPeriod;
  final int heroIdx;
  final ValueChanged<int> onDot;
  const _HeroCard({required this.dish, required this.period, required this.parallax,
    required this.dishesInPeriod, required this.heroIdx, required this.onDot});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    final settings = ref.watch(settingsProvider);
    final sky = AppColors.skyFor(period.id);
    final dark = period == DayPeriod.jioni || period == DayPeriod.usiku;
    final fg = dark ? Colors.white : AppColors.navy;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
      child: Stack(children: [
        // Sky gradient (animated transition on period change)
        AnimatedContainer(
          duration: const Duration(milliseconds: 700),
          curve: Curves.easeInOut,
          height: 300,
          decoration: BoxDecoration(
            gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: sky),
            borderRadius: BorderRadius.circular(AppRadius.hero),
            boxShadow: [cardShadow()]),
        ),
        // Stars at night
        if (period == DayPeriod.usiku)
          Positioned.fill(child: ClipRRect(
            borderRadius: BorderRadius.circular(AppRadius.hero),
            child: CustomPaint(painter: StarsPainter(0.5)))),
        // Sun/moon mini illustration
        Positioned(
          top: 14, right: 64,
          child: Icon(_periodIcon(period), size: 30, color: fg),
        ),
        // Content
        SizedBox(
          height: 300,
          child: Row(children: [
            // Floating plate (bob + parallax)
            Expanded(
              flex: 5,
              child: Transform.translate(
                offset: Offset(0, -parallax * 0.06),
                child: Center(
                  child: GestureDetector(
                    onTap: () => context.push('/dish/${dish.id}'),
                    child: Hero(
                      tag: 'dish-${dish.id}',
                      child: Container(
                        width: 150, height: 150,
                        decoration: BoxDecoration(shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 4),
                          boxShadow: [cardShadow()]),
                        child: ClipOval(child: DishImage(dish: dish, width: 150, height: 150)),
                      ).animate().slideY(begin: -0.05, end: 0.05, duration: 1800.ms)
                          .then().slideY(begin: 0.05, end: -0.05, duration: 1800.ms),
                    ),
                  ),
                ),
              ),
            ),
            // Text
            Expanded(
              flex: 6,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(4, 18, 56, 14),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(settings.sw ? period.labelSw : period.labelEn,
                    style: TextStyle(color: fg, fontWeight: FontWeight.w800, fontSize: 13)),
                  const SizedBox(height: 4),
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 400),
                    child: Text(dish.nameFor(settings.sw), key: ValueKey(dish.id),
                      style: displayStyle(size: 34, color: fg)),
                  ),
                  const SizedBox(height: 6),
                  Text(settings.sw ? period.heroLine : period.heroLineEn,
                    style: TextStyle(color: fg.withValues(alpha: 0.85), fontSize: 13, height: 1.35),
                    maxLines: 3, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 8),
                  PriceText(dish.price, size: 20, color: dark ? AppColors.yellow : AppColors.navy),
                  const SizedBox(height: 10),
                  Row(children: [
                    Expanded(
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.navy, foregroundColor: Colors.white,
                          minimumSize: const Size.fromHeight(46)),
                        onPressed: () {
                          HapticFeedback.lightImpact();
                          ref.read(cartProvider.notifier).add(CartItem(dishId: dish.id));
                          showBongoToast(context, s.addedToast);
                        },
                        child: Text(s.addToCart, style: const TextStyle(fontSize: 14)),
                      ),
                    ),
                  ]),
                  GestureDetector(
                    onTap: () => context.push('/dish/${dish.id}'),
                    child: Text(s.viewDish,
                      style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 13,
                        decoration: TextDecoration.underline)),
                  ),
                ]),
              ),
            ),
          ]),
        ),
        // Dot indicators
        Positioned(
          bottom: 10, left: 20,
          child: Row(children: [
            for (var i = 0; i < dishesInPeriod.length; i++)
              GestureDetector(
                onTap: () => onDot(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 250),
                  margin: const EdgeInsets.only(right: 5),
                  width: i == heroIdx ? 20 : 7, height: 7,
                  decoration: BoxDecoration(
                    color: i == heroIdx ? AppColors.orange : fg.withValues(alpha: 0.4),
                    borderRadius: BorderRadius.circular(4)),
                ),
              ),
          ]),
        ),
        // ── Vertical time-rail dock (right edge) ──
        Positioned(
          right: 8, top: 0, bottom: 0,
          child: Center(child: _TimeRail(current: period)),
        ),
      ]),
    );
  }
}

class _TimeRail extends ConsumerWidget {
  final DayPeriod current;
  const _TimeRail({required this.current});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.75),
        borderRadius: BorderRadius.circular(24)),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        for (final p in DayPeriod.values) ...[
          GestureDetector(
            onTap: () {
              HapticFeedback.selectionClick();
              ref.read(periodOverrideProvider.notifier).state = p;
            },
            child: Column(children: [
              Container(
                width: 34, height: 34,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: p == current ? AppColors.orange : Colors.transparent, width: 2.5),
                  color: p == current ? AppColors.orange.withValues(alpha: 0.15) : Colors.transparent),
                child: Center(child: Icon(_periodIcon(p), size: 17, color: p == current ? AppColors.orange : AppColors.navy)),
              ),
              const SizedBox(height: 2),
              Text(settings.sw ? p.labelSw : p.labelEn,
                style: TextStyle(fontSize: 8, fontWeight: FontWeight.w800,
                  color: p == current ? AppColors.orange : AppColors.navy40)),
            ]),
          ),
          if (p != DayPeriod.values.last) const SizedBox(height: 8),
        ],
      ]),
    );
  }
}

/// ── Promo carousel (2–3 orange banners) ─────────────────────────────────────
class _PromoCarousel extends StatefulWidget {
  final int idx;
  final ValueChanged<int> onPage;
  const _PromoCarousel({required this.idx, required this.onPage});
  @override
  State<_PromoCarousel> createState() => _PromoCarouselState();
}

class _PromoCarouselState extends State<_PromoCarousel> {
  static const _promos = [
    ('Tumia kode KARIBU50', 'Punguzo 50% oda yako ya kwanza!', Icons.fastfood_rounded),
    ('Usafiri wa bure', 'Kwa oda zaidi ya TSh 20,000', Icons.two_wheeler_rounded),
    ('Pointi mara mbili', 'Kila Ijumaa — kusanya zaidi', Icons.stars_rounded),
  ];
  final _pageCtrl = PageController();
  Timer? _auto;
  @override
  void initState() {
    super.initState();
    _auto = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted || !_pageCtrl.hasClients) return;
      _pageCtrl.animateToPage((widget.idx + 1) % _promos.length,
        duration: const Duration(milliseconds: 450), curve: Curves.easeOutCubic);
    });
  }

  @override
  void dispose() {
    _auto?.cancel();
    _pageCtrl.dispose();
    super.dispose();
  }
  @override
  Widget build(BuildContext context) {
    return Column(children: [
      SizedBox(
        height: 110,
        child: PageView.builder(
          controller: _pageCtrl,
          itemCount: _promos.length,
          onPageChanged: widget.onPage,
          itemBuilder: (_, i) {
            final (t, b, icon) = _promos[i];
            return Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [AppColors.orange, AppColors.orangePressed]),
                  borderRadius: BorderRadius.circular(AppRadius.card),
                  boxShadow: [orangeGlow()]),
                child: Row(children: [
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center, children: [
                      Text(t, style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
                      Text(b, style: const TextStyle(color: Colors.white70, fontSize: 13)),
                      const SizedBox(height: 8),
                      GestureDetector(
                        onTap: () => context.go('/menu'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
                          child: const Text('Oda Sasa', style: TextStyle(color: AppColors.orange, fontWeight: FontWeight.w800, fontSize: 13)),
                        ),
                      ),
                    ])),
                  Icon(icon, size: 52, color: Colors.white),
                ]),
              ),
            );
          },
        ),
      ),
      const SizedBox(height: 8),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        for (var i = 0; i < _promos.length; i++)
          AnimatedContainer(
            duration: const Duration(milliseconds: 250),
            margin: const EdgeInsets.symmetric(horizontal: 3),
            width: widget.idx == i ? 18 : 6, height: 6,
            decoration: BoxDecoration(
              color: widget.idx == i ? AppColors.orange : AppColors.navy08,
              borderRadius: BorderRadius.circular(3)),
          ),
      ]),
    ]);
  }
}

/// ── Category tiles ──────────────────────────────────────────────────────────
class _CategoryRow extends StatelessWidget {
  final String selected;
  final ValueChanged<String> onPick;
  const _CategoryRow({required this.selected, required this.onPick});
  static const _cats = [
    ('wali', 'assets/plates/pilau.webp', 'Wali & Mboga'),
    ('choma', 'assets/plates/nyama.webp', 'Nyama Choma'),
    ('mchuzi', 'assets/plates/samaki.webp', 'Samaki'),
    ('vitafunwa', 'assets/plates/kuku-chapati.webp', 'Chapati/Mandazi'),
    ('maalum', 'assets/plates/pizza.webp', 'Vitafunio'),
    ('vinywaji', 'assets/plates/juisi.webp', 'Vinywaji'),
  ];
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 108,
        child: ListView.builder(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          itemCount: _cats.length,
          itemBuilder: (_, i) {
            final (id, img, label) = _cats[i];
            final active = selected == id;
            return GestureDetector(
              onTap: () {
                onPick(id);
                context.go('/menu');
              },
              child: Container(
                width: 94, margin: const EdgeInsets.only(right: 12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20), boxShadow: [cardShadow()],
                  border: Border.all(
                    color: active ? AppColors.orange : Colors.transparent, width: 2.5)),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: Stack(children: [
                    Image.asset(img, fit: BoxFit.cover, width: double.infinity, height: double.infinity),
                    Positioned(left: 0, right: 0, bottom: 0, height: 54,
                      child: DecoratedBox(decoration: BoxDecoration(
                        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter,
                          colors: [Colors.transparent, AppColors.navy.withValues(alpha: 0.78)])))),
                    Positioned(left: 8, right: 8, bottom: 8,
                      child: Text(label, maxLines: 2, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: Colors.white, fontSize: 11.5,
                          fontWeight: FontWeight.w800, height: 1.15))),
                  ]),
                ),
              ),
            );
          },
        ),
      );
}

/// ── Trending horizontal cards ───────────────────────────────────────────────
class _TrendingRow extends ConsumerWidget {
  final List<Dish> dishes;
  const _TrendingRow({required this.dishes});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    if (dishes.isEmpty) return const SizedBox.shrink();
    return SizedBox(
      height: 230,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: dishes.length,
        itemBuilder: (_, i) {
          final d = dishes[i];
          final chef = ref.watch(chefByIdProvider(d.chefId));
          return GestureDetector(
            onTap: () => context.push('/dish/${d.id}'),
            child: Container(
              width: 200, margin: const EdgeInsets.only(right: 14),
              decoration: BoxDecoration(color: AppColors.white,
                borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Stack(children: [
                  ClipRRect(
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(AppRadius.card)),
                    child: Hero(tag: 'dish-${d.id}', child: DishImage(dish: d, width: 200, height: 120))),
                  Positioned(top: 8, right: 8, child: FavButton(dishId: d.id)),
                  Positioned(bottom: 8, left: 8, child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(12)),
                    child: Text(prepText(d.prepMinutes, sw: settings.sw),
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)))),
                ]),
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(d.nameFor(settings.sw),
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                      maxLines: 1, overflow: TextOverflow.ellipsis),
                    Text('${chef?.name ?? ''} · ${ratingText(d.rating, d.reviews)}',
                      style: const TextStyle(fontSize: 12, color: AppColors.navy40)),
                    const SizedBox(height: 6),
                    Row(children: [
                      PriceText(d.price),
                      const Spacer(),
                      GestureDetector(
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(cartProvider.notifier).add(CartItem(dishId: d.id));
                          showBongoToast(context, ref.read(stringsProvider).addedToast);
                        },
                        child: Container(
                          width: 34, height: 34,
                          decoration: BoxDecoration(color: AppColors.orange, shape: BoxShape.circle,
                            boxShadow: [orangeGlow()]),
                          child: const Icon(Icons.add, color: Colors.white, size: 20)),
                      ),
                    ]),
                  ]),
                ),
              ]),
            ).animate().fadeIn(delay: (i * 80).ms).slideX(begin: 0.08, end: 0, duration: 400.ms),
          );
        },
      ),
    );
  }
}

/// ── Rewards card ────────────────────────────────────────────────────────────
class _RewardsCard extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(stringsProvider);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 24, 20, 0),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: AppColors.white,
          borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
        child: Row(children: [
          Container(
            width: 56, height: 56,
            decoration: const BoxDecoration(color: AppColors.cream, shape: BoxShape.circle),
            child: const Center(child: Icon(Icons.eco_rounded, size: 28, color: AppColors.green))),
          const SizedBox(width: 14),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(s.rewards, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
            Text(s.rewardsBody, style: const TextStyle(fontSize: 13, color: AppColors.navy40)),
          ])),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(0, 42),
              padding: const EdgeInsets.symmetric(horizontal: 18)),
            onPressed: () => context.push('/profile'),
            child: Text(s.join)),
        ]),
      ),
    );
  }
}

/// ── Chefs strip ─────────────────────────────────────────────────────────────
class _ChefStrip extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final chefs = ref.watch(chefsProvider);
    return SizedBox(
      height: 110,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: chefs.length,
        itemBuilder: (_, i) => GestureDetector(
          onTap: () => context.push('/chef/${chefs[i].id}'),
          child: Column(children: [
            ChefAvatar(chef: chefs[i], radius: 32),
            const SizedBox(height: 6),
            Text(chefs[i].name, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
            Text('★ ${chefs[i].rating.toStringAsFixed(1)}',
              style: const TextStyle(fontSize: 11, color: AppColors.navy40)),
          ]),
        ),
      ),
    );
  }
}

/// ── Navy story teaser ───────────────────────────────────────────────────────
class _StoryTeaser extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 0),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: AppColors.navy,
            borderRadius: BorderRadius.circular(AppRadius.card)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Dar yetu', style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900)),
            const Text('Jiji lina njaa. Sisi tunalisha.',
              style: TextStyle(color: Colors.white70, fontSize: 14)),
            const SizedBox(height: 12),
            AnimatedSkyline(color: AppColors.orange.withValues(alpha: 0.8), height: 60),
            const SizedBox(height: 12),
            GestureDetector(
              onTap: () => context.push('/story'),
              child: const Text('Soma kuhusu jiko letu →',
                style: TextStyle(color: AppColors.orange, fontWeight: FontWeight.w800)),
            ),
          ]),
        ),
      );
}

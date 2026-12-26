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

class _Msg {
  final bool mine;
  final String text;
  final List<Dish> dishes;
  const _Msg(this.text, {this.dishes = const []}) : mine = false;
  const _Msg.user(this.text) : mine = true, dishes = const [];
}

/// ULIZA MPISHI — chat like the website, answered locally from the
/// BongoFoodie menu (budget, haraka, bila nyama, ukali, samaki...).
/// Works fully offline; replies carry dish cards you can add to cart.
class MpishiScreen extends ConsumerStatefulWidget {
  const MpishiScreen({super.key});
  @override
  ConsumerState<MpishiScreen> createState() => _MpishiScreenState();
}

class _MpishiScreenState extends ConsumerState<MpishiScreen> {
  final _ctrl = TextEditingController();
  final _scroll = ScrollController();
  final List<_Msg> _msgs = [];
  bool _typing = false;

  @override
  void initState() {
    super.initState();
    final sw = ref.read(settingsProvider).sw;
    _msgs.add(_Msg(sw
        ? 'Karibu! Niambie una shilingi ngapi, una haraka kiasi gani, au kitu usichokula. Nitakuchagua kutoka kwenye menyu.'
        : "Welcome! Tell me your budget, how fast you need it, or what you don't eat. I'll pick from the menu for you."));
  }

  @override
  void dispose() {
    _ctrl.dispose();
    _scroll.dispose();
    super.dispose();
  }

  int? _budget(String q) {
    final m = RegExp(r'(\d{1,3}(?:[.,]\d{3})+|\d{3,7})').firstMatch(q);
    if (m != null) {
      var v = int.tryParse(m.group(1)!.replaceAll(RegExp(r'[.,]'), '')) ?? 0;
      if (q.substring(m.end).contains('elfu')) v *= 1000;
      if (v > 0) return v;
    }
    const words = {
      'moja': 1, 'mbili': 2, 'tatu': 3, 'nne': 4, 'tano': 5,
      'sita': 6, 'saba': 7, 'nane': 8, 'tisa': 9, 'kumi': 10,
    };
    for (final e in words.entries) {
      if (q.contains(e.key)) {
        final after = q.substring(q.indexOf(e.key) + e.key.length);
        return after.contains('elfu') ? e.value * 1000 : e.value * 1000;
      }
    }
    return null;
  }

  List<Dish> _filter(String ql, List<Dish> all) {
    var list = List<Dish>.from(all);
    final budget = _budget(ql);
    if (budget != null) list = list.where((d) => d.price <= budget).toList();
    if (ql.contains('haraka') || ql.contains('chap')) {
      list = list.where((d) => d.prepMinutes <= 18).toList();
    }
    if (ql.contains('sili nyama') || ql.contains('bila nyama') || ql.contains('sitaki nyama')) {
      list = list.where((d) {
        final hay = '${d.name} ${d.nameEn} ${d.ingredients.join(' ')}'.toLowerCase();
        return !(hay.contains('nyama') || hay.contains('mbuzi') ||
            hay.contains('beef') || hay.contains('ngombe'));
      }).toList();
    }
    if ((ql.contains('kali') || ql.contains('pilipili')) && !ql.contains('bila pilipili')) {
      list = list.where((d) => d.spice >= 2).toList();
    }
    if (ql.contains('bila pilipili') || ql.contains('sinunui pilipili') || ql.contains('hapana pilipili')) {
      list = list.where((d) => d.spice == 0).toList();
    }
    if (ql.contains('afya') || ql.contains('healthy')) {
      list = list.where((d) => d.kcal <= 600).toList();
    }
    if (ql.contains('watoto')) {
      list = list.where((d) => d.spice == 0 && d.price <= 9000).toList();
    }
    if (ql.contains('kitamu') || ql.contains('vitamu')) {
      list = list.where((d) => d.category == 'vinywaji').toList();
    }
    if (ql.contains('samaki')) {
      list = list.where((d) => '${d.name} ${d.nameEn}'.toLowerCase().contains('samaki')).toList();
    }
    if (ql.contains('kuku')) {
      list = list.where((d) => '${d.name} ${d.nameEn}'.toLowerCase().contains('kuku')).toList();
    }
    if (ql.contains('pilau') || ql.contains('biryani')) {
      list = list.where((d) {
        final n = '${d.name} ${d.nameEn}'.toLowerCase();
        return n.contains('pilau') || n.contains('biryani');
      }).toList();
    }
    for (final p in const ['asubuhi', 'mchana', 'jioni', 'usiku']) {
      if (ql.contains(p)) {
        list = list.where((d) => d.suits(p)).toList();
        break;
      }
    }
    if (ql.contains('njaa') || ql.contains('kubwa')) {
      list.sort((a, b) => b.kcal.compareTo(a.kcal));
    } else {
      list.sort((a, b) => b.rating.compareTo(a.rating));
    }
    return list;
  }

  void _scrollDown() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
          duration: 300.ms, curve: Curves.easeOut);
      }
    });
  }

  void _send([String? preset]) {
    final text = (preset ?? _ctrl.text).trim();
    if (text.isEmpty || _typing) return;
    _ctrl.clear();
    setState(() {
      _msgs.add(_Msg.user(text));
      _typing = true;
    });
    _scrollDown();
    final sw = ref.read(settingsProvider).sw;
    final all = ref.read(dishesProvider);
    final ql = text.toLowerCase();
    final budget = _budget(ql);
    Future.delayed(const Duration(milliseconds: 650), () {
      if (!mounted) return;
      var dishes = _filter(ql, all);
      final String reply;
      if (dishes.isEmpty) {
        dishes = [...all]..sort((a, b) => a.price.compareTo(b.price));
        dishes = dishes.take(3).toList();
        reply = sw
            ? 'Sikupata sahani inayolingana kabisa — lakini hizi ni za bei nafuu na zinazovuma:'
            : 'Nothing matched exactly — here are affordable, popular dishes:';
      } else {
        dishes = dishes.take(3).toList();
        const known = ['haraka', 'nyama', 'kali', 'pilipili', 'samaki', 'kuku', 'pilau',
          'biryani', 'njaa', 'kubwa', 'asubuhi', 'mchana', 'jioni', 'usiku', 'kitamu',
          'afya', 'watoto', 'chap'];
        final vague = budget == null && !known.any(ql.contains);
        if (vague) {
          final period = ref.read(effectivePeriodProvider);
          final pd = all.where((d) => d.suits(period.id)).toList()
            ..sort((a, b) => b.rating.compareTo(a.rating));
          if (pd.isNotEmpty) dishes = pd.take(3).toList();
          reply = sw
              ? 'Kwa saa hii (${period.labelSw.toLowerCase()}), watu wa Dar wanapenda hizi:'
              : 'Right now (${period.labelEn.toLowerCase()}), Dar loves these:';
        } else if (ql.contains('habari') || ql.contains('jambo') || ql.contains('hello') || ql.contains('karibu')) {
          reply = sw ? 'Karibu tena! Hizi ni sahani zinazovuma sasa hivi:' : 'Welcome! Trending right now:';
        } else {
          reply = sw
              ? 'Hizi hapa${budget != null ? ' (chini ya ${tsh(budget)})' : ''} — sahani zinazokufaa kutoka jikoni kwetu:'
              : 'Here${budget != null ? ' (under ${tsh(budget)})' : ''} — dishes that fit you from our kitchen:';
        }
      }
      setState(() {
        _typing = false;
        _msgs.add(_Msg(reply, dishes: dishes));
      });
      _scrollDown();
    });
  }

  @override
  Widget build(BuildContext context) {
    final sw = ref.watch(settingsProvider).sw;
    final chips = sw
        ? const ['Nina 8,000 na nina haraka', 'Sili nyama', 'Kitu kikali cha usiku', 'Sahani ya mchana yenye bei nafuu', 'Kitu kitamu', 'Cha afya, nishibe']
        : const ['I have 8,000 and I am in a hurry', 'No meat', 'Something spicy tonight', 'Cheap lunch dishes', 'Something sweet', 'Healthy and filling'];
    return Scaffold(
      body: Column(children: [
        // Orange header band (like the website)
        Container(
          width: double.infinity,
          color: AppColors.orange,
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
          child: Row(children: [
            ClipRRect(borderRadius: BorderRadius.circular(16),
              child: Image.asset('assets/plates/chef-mascot.png', width: 58, height: 58, fit: BoxFit.cover)),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(sw ? 'Uliza mpishi' : 'Ask the chef',
                style: displayStyle(size: 32, color: AppColors.navy)),
              Text(sw ? 'Anajibu kutoka menyu ya BongoFoodie tu' : 'Answers from the BongoFoodie menu only',
                style: TextStyle(color: AppColors.navy.withValues(alpha: 0.75),
                  fontSize: 12, fontWeight: FontWeight.w600)),
            ])),
          ]),
        ),
        Expanded(
          child: ListView.builder(
            controller: _scroll,
            padding: const EdgeInsets.all(16),
            itemCount: _msgs.length + (_typing ? 1 : 0),
            itemBuilder: (_, i) {
              if (i == _msgs.length) return _typingBubble(sw);
              return _bubble(_msgs[i], sw);
            },
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              for (final c in chips)
                GestureDetector(
                  onTap: () => _send(c),
                  child: Container(
                    alignment: Alignment.center,
                    margin: const EdgeInsets.only(right: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: AppColors.white,
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(color: AppColors.navy, width: 1.5)),
                    child: Text(c, style: const TextStyle(
                      color: AppColors.navy, fontSize: 13, fontWeight: FontWeight.w600)),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
          child: Row(children: [
            Expanded(
              child: TextField(
                controller: _ctrl,
                decoration: InputDecoration(
                  hintText: sw ? 'Andika swali lako' : 'Type your question'),
                onSubmitted: (_) => _send(),
              ),
            ),
            const SizedBox(width: 10),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.navy,
                minimumSize: const Size(0, 50),
                padding: const EdgeInsets.symmetric(horizontal: 20)),
              onPressed: () => _send(),
              child: Text(sw ? 'Tuma' : 'Send'),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Text(
            sw ? 'Mpishi huyu anajibu kwa kutumia menyu ya BongoFoodie tu.'
               : 'This chef answers using the BongoFoodie menu only.',
            style: const TextStyle(color: AppColors.quiet, fontSize: 12)),
        ),
        const SizedBox(height: 92), // room for the floating pill dock
      ]),
    );
  }

  Widget _typingBubble(bool sw) => Align(
        alignment: Alignment.centerLeft,
        child: Container(
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(color: AppColors.white,
            borderRadius: BorderRadius.circular(16), boxShadow: [cardShadow()]),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const SizedBox(width: 16, height: 16,
              child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.orange)),
            const SizedBox(width: 8),
            Text(sw ? 'Mpishi anaandika…' : 'Chef is typing…',
              style: const TextStyle(color: AppColors.quiet, fontSize: 13)),
          ]),
        ),
      );

  Widget _bubble(_Msg m, bool sw) {
    final maxW = MediaQuery.sizeOf(context).width * 0.82;
    if (m.mine) {
      return Align(
        alignment: Alignment.centerRight,
        child: Container(
          constraints: BoxConstraints(maxWidth: maxW),
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: BoxDecoration(color: AppColors.navy,
            borderRadius: BorderRadius.circular(16)),
          child: Text(m.text, style: const TextStyle(
            color: Colors.white, fontSize: 14, height: 1.4)),
        ),
      ).animate().fadeIn(duration: 200.ms);
    }
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        constraints: BoxConstraints(maxWidth: maxW),
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: AppColors.white,
          borderRadius: BorderRadius.circular(16), boxShadow: [cardShadow()]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(m.text, style: const TextStyle(fontSize: 14, height: 1.45)),
          if (m.dishes.isNotEmpty) ...[
            const SizedBox(height: 10),
            for (final d in m.dishes) _dishRow(d, sw),
          ],
        ]),
      ),
    ).animate().fadeIn(duration: 250.ms);
  }

  Widget _dishRow(Dish d, bool sw) => GestureDetector(
        onTap: () => context.push('/dish/${d.id}'),
        child: Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Row(children: [
            ClipRRect(borderRadius: BorderRadius.circular(12),
              child: DishImage(dish: d, width: 46, height: 46)),
            const SizedBox(width: 10),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(d.nameFor(sw), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                maxLines: 1, overflow: TextOverflow.ellipsis),
              Text('${prepText(d.prepMinutes, sw: sw)} · ★ ${d.rating.toStringAsFixed(1)}',
                style: const TextStyle(fontSize: 11, color: AppColors.quiet)),
            ])),
            PriceText(d.price, size: 13),
            const SizedBox(width: 8),
            GestureDetector(
              onTap: () {
                HapticFeedback.lightImpact();
                ref.read(cartProvider.notifier).add(CartItem(dishId: d.id));
                showBongoToast(context, ref.read(stringsProvider).addedToast);
              },
              child: Container(
                width: 32, height: 32,
                decoration: const BoxDecoration(color: AppColors.orange, shape: BoxShape.circle),
                child: const Icon(Icons.add, color: Colors.white, size: 18)),
            ),
          ]),
        ),
      );
}

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/di.dart';
import '../../app/theme.dart';

/// MSAADA (Help) — FAQ accordion (malipayo, usafirishaji, kubatilisha oda)
/// + WhatsApp / Simu / Barua pepe cards.
class HelpScreen extends ConsumerWidget {
  const HelpScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);
    final sw = settings.sw;
    final shop = ref.watch(shopSettingsProvider).value;
    final faqs = <(String, String)>[
      (sw ? 'Nalipaje?' : 'How do I pay?',
       sw ? 'Taslimu chakula kikifika, au kwa Lipa Namba (M-Pesa, Airtel Money, Mixx by Yas, Kadi). Jiko linakutumia namba kwenye WhatsApp.'
          : 'Cash on delivery, or Lipa Namba (M-Pesa, Airtel Money, Mixx by Yas, Kadi). The kitchen sends the number on WhatsApp.'),
      (sw ? 'Nauli ni kiasi gani?' : 'How much is delivery?',
       sw ? 'Nauli ni TSh 3,000 kwa oda moja, na inaonekana kwenye kikapu kabla hujaweka oda.'
          : 'Delivery is TSh 3,000 per order, shown in the cart before you place it.'),
      (sw ? 'Naweza kughairi oda?' : 'Can I cancel?',
       sw ? 'Ndiyo — kwenye ukurasa wa ufuatiliaji bonyeza Ghairi. Ukiwa na shaka, wapigie jikoni mapema iwezekanavyo.'
          : 'Yes — tap Cancel on the tracking page. If unsure, call the kitchen as early as possible.'),
      (sw ? 'Mnafungua saa ngapi?' : 'When are you open?',
       sw ? 'Kila siku kuanzia saa 2 asubuhi hadi saa 4 usiku (08:00–22:00 Dar time).'
          : 'Every day 08:00–22:00 Dar time.'),
      (sw ? 'Nina mzio. Nifanyeje?' : 'I have an allergy. What should I do?',
       sw ? 'Kila sahani inaonyesha viungo. Mzio wako ukiwa mkali, piga jikoni kwanza.'
          : 'Every dish lists ingredients. If your allergy is severe, call the kitchen first.'),
    ];
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.arrow_back_rounded), onPressed: () => context.pop()),
        title: Text(sw ? 'Msaada' : 'Help',
          style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        children: [
          Text(sw ? 'Tukusaidie nini?' : 'How can we help?',
            style: displayStyle(size: 30)),
          const SizedBox(height: 16),
          for (final (q, a) in faqs)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              decoration: BoxDecoration(color: AppColors.white,
                borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
              child: ExpansionTile(
                title: Text(q, style: const TextStyle(fontWeight: FontWeight.w800)),
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    child: Text(a, style: const TextStyle(fontSize: 14, height: 1.5))),
                ],
              ),
            ).animate().fadeIn(duration: 350.ms),
          const SizedBox(height: 16),
          Text(sw ? 'Wasiliana nasi' : 'Contact us', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          _contact(Icons.chat_rounded, 'WhatsApp', shop?.whatsapp ?? '255790942616',
            () => launchUrl(Uri.parse('https://wa.me/${shop?.whatsapp ?? '255790942616'}'))),
          _contact(Icons.call_rounded, sw ? 'Simu' : 'Phone', shop?.phoneLabel ?? '+255 790 942 616',
            () => launchUrl(Uri.parse('tel:${shop?.phone ?? '+255790942616'}'))),
          _contact(Icons.mail_rounded, sw ? 'Barua pepe' : 'Email', shop?.email ?? 'info@tanzaniareach.com',
            () => launchUrl(Uri.parse('mailto:${shop?.email ?? 'info@tanzaniareach.com'}'))),
        ],
      ),
    );
  }

  Widget _contact(IconData icon, String label, String value, VoidCallback fn) =>
      GestureDetector(
        onTap: fn,
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: AppColors.white,
            borderRadius: BorderRadius.circular(AppRadius.card), boxShadow: [cardShadow()]),
          child: Row(children: [
            Container(width: 44, height: 44,
              decoration: const BoxDecoration(color: AppColors.cream, shape: BoxShape.circle),
              child: Icon(icon, color: AppColors.orange)),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
              Text(value, style: const TextStyle(fontSize: 13, color: AppColors.navy40)),
            ])),
            const Icon(Icons.arrow_forward_ios_rounded, size: 16, color: AppColors.navy40),
          ]),
        ),
      );
}

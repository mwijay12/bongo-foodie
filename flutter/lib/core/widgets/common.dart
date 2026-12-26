import 'dart:convert';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shimmer/shimmer.dart';

import '../../app/di.dart';
import '../../app/theme.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/models.dart';

/// Dish image: asset / network / data-URL (Firestore dishImages) with shimmer.
class DishImage extends StatelessWidget {
  final Dish dish;
  final double? width, height;
  final BoxFit fit;
  const DishImage({super.key, required this.dish, this.width, this.height, this.fit = BoxFit.cover});

  @override
  Widget build(BuildContext context) {
    final src = dish.image;
    Widget img;
    if (src.startsWith('data:image')) {
      try {
        final bytes = base64Decode(src.split(',').last);
        img = Image.memory(bytes, width: width, height: height, fit: fit);
      } catch (_) {
        img = _placeholder();
      }
    } else if (src.startsWith('http')) {
      img = CachedNetworkImage(
        imageUrl: src, width: width, height: height, fit: fit,
        placeholder: (_, __) => _shimmer(),
        errorWidget: (_, __, ___) => _placeholder());
    } else if (src.isNotEmpty) {
      img = Image.asset(src, width: width, height: height, fit: fit,
        errorBuilder: (_, __, ___) => _placeholder());
    } else {
      img = _placeholder();
    }
    return img;
  }

  Widget _shimmer() => Shimmer.fromColors(
        baseColor: AppColors.navy08, highlightColor: AppColors.white,
        child: Container(width: width, height: height, color: AppColors.white));
  Widget _placeholder() => Container(
        width: width, height: height,
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [AppColors.turquoiseTop, AppColors.turquoiseBottom])),
        child: const Center(child: Icon(Icons.restaurant_rounded, size: 36, color: AppColors.navy40)));
}

/// Circular chef avatar.
class ChefAvatar extends StatelessWidget {
  final Chef chef;
  final double radius;
  const ChefAvatar({super.key, required this.chef, this.radius = 28});
  @override
  Widget build(BuildContext context) => CircleAvatar(
        radius: radius,
        backgroundColor: AppColors.cream,
        backgroundImage: chef.avatar.startsWith('http')
            ? CachedNetworkImageProvider(chef.avatar)
            : AssetImage(chef.avatar) as ImageProvider,
      );
}

/// Section header: title + "View All →"
class SectionHeader extends StatelessWidget {
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;
  const SectionHeader({super.key, required this.title, this.actionLabel, this.onAction});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 12),
        child: Row(children: [
          Expanded(child: Text(title, style: Theme.of(context).textTheme.titleLarge)),
          if (actionLabel != null)
            GestureDetector(
              onTap: onAction,
              child: Text('$actionLabel →',
                  style: const TextStyle(color: AppColors.orange, fontWeight: FontWeight.w700)),
            ),
        ]),
      );
}

/// − qty + stepper (min 48dp touch target).
class QtyStepper extends StatelessWidget {
  final int qty;
  final ValueChanged<int> onChanged;
  final bool compact;
  const QtyStepper({super.key, required this.qty, required this.onChanged, this.compact = false});
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: AppColors.navy, borderRadius: BorderRadius.circular(AppRadius.pill)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          _btn(Icons.remove, () => onChanged(qty - 1)),
          SizedBox(width: compact ? 28 : 34, child: Text('$qty',
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800))),
          _btn(Icons.add, () => onChanged(qty + 1)),
        ]),
      );
  Widget _btn(IconData icon, VoidCallback fn) => InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          fn();
        },
        borderRadius: BorderRadius.circular(AppRadius.pill),
        child: Padding(padding: const EdgeInsets.all(10), child: Icon(icon, color: Colors.white, size: 18)),
      );
}

/// Heart favorite toggle with pop animation.
class FavButton extends ConsumerWidget {
  final String dishId;
  final Color bg;
  const FavButton({super.key, required this.dishId, this.bg = AppColors.white});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fav = ref.watch(favoritesProvider).contains(dishId);
    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        ref.read(favoritesProvider.notifier).toggle(dishId);
      },
      child: Container(
        width: 36, height: 36,
        decoration: BoxDecoration(color: bg, shape: BoxShape.circle,
          boxShadow: [cardShadow()]),
        child: Icon(fav ? Icons.favorite : Icons.favorite_border,
          color: fav ? AppColors.orange : AppColors.navy, size: 19),
      ),
    ).animate(target: fav ? 1 : 0, effects: [
      const ScaleEffect(begin: Offset(1, 1), end: Offset(1.25, 1.25), duration: Duration(milliseconds: 140)),
    ]);
  }
}

/// Price text, bold tabular.
class PriceText extends StatelessWidget {
  final int amount;
  final double size;
  final Color color;
  const PriceText(this.amount, {super.key, this.size = 16, this.color = AppColors.orange});
  @override
  Widget build(BuildContext context) => Text(tsh(amount),
      style: TextStyle(fontSize: size, fontWeight: FontWeight.w800, color: color,
        fontFeatures: const [FontFeature.tabularFigures()]));
}

/// Skeleton shimmer card for menu loading.
class SkeletonCard extends StatelessWidget {
  const SkeletonCard({super.key});
  @override
  Widget build(BuildContext context) => Shimmer.fromColors(
        baseColor: AppColors.navy08, highlightColor: AppColors.white,
        child: Container(
          decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(AppRadius.card)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(height: 110, decoration: const BoxDecoration(
              color: AppColors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.card)))),
            const Padding(padding: EdgeInsets.all(12), child: Column(
              crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(height: 14, width: 120, child: ColoredBox(color: AppColors.white)),
                SizedBox(height: 8),
                SizedBox(height: 12, width: 80, child: ColoredBox(color: AppColors.white)),
              ])),
          ]),
        ),
      );
}

/// Offline banner (graceful offline, like web).
class OfflineBanner extends StatelessWidget {
  final String message;
  const OfflineBanner({super.key, required this.message});
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity, padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        color: AppColors.navy,
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          const Icon(Icons.wifi_off_rounded, color: Colors.white, size: 16),
          const SizedBox(width: 8),
          Flexible(child: Text(message, textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600))),
        ]),
      );
}

/// Toast (Swahili copy).
void showBongoToast(BuildContext context, String msg) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    content: Text(msg, style: const TextStyle(fontWeight: FontWeight.w600)),
    behavior: SnackBarBehavior.floating,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.chip)),
    duration: const Duration(seconds: 2),
  ));
}

/// Flying dot: add-to-cart flight from [from] to the cart badge.
Future<void> flyToCart(BuildContext context, Offset from) async {
  final overlay = Overlay.of(context);
  final entry = OverlayEntry(builder: (_) {
    return Positioned(
      left: from.dx - 10, top: from.dy - 10,
      child: Container(width: 20, height: 20,
        decoration: const BoxDecoration(color: AppColors.orange, shape: BoxShape.circle)),
    );
  });
  overlay.insert(entry);
  await Future<void>.delayed(const Duration(milliseconds: 450));
  entry.remove();
  HapticFeedback.lightImpact();
}

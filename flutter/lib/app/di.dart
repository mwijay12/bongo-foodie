import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/utils/swahili_time.dart';
import '../data/models/models.dart';
import '../data/repositories/repositories.dart';
import 'strings.dart';

/// ── Repositories (singletons) ───────────────────────────────────────────────
final menuRepoProvider = Provider<MenuRepository>((_) => MenuRepository());
final orderRepoProvider = Provider<OrderRepository>(
    (ref) => OrderRepository(ref.watch(menuRepoProvider)));
final authRepoProvider = ChangeNotifierProvider<AuthRepository>((_) => AuthRepository());

/// ── Settings (language / dark / area / points) ──────────────────────────────
class SettingsState {
  final bool sw, dark;
  final String areaId;
  final int points;
  const SettingsState({this.sw = true, this.dark = false,
    this.areaId = 'mikocheni', this.points = 240});
  SettingsState copyWith({bool? sw, bool? dark, String? areaId, int? points}) =>
      SettingsState(sw: sw ?? this.sw, dark: dark ?? this.dark,
        areaId: areaId ?? this.areaId, points: points ?? this.points);
}

class SettingsNotifier extends StateNotifier<SettingsState> {
  SettingsNotifier()
      : super(SettingsState(
          sw: LocalStore.lang == 'sw', dark: LocalStore.dark,
          areaId: LocalStore.areaId, points: LocalStore.points));
  void toggleLang() {
    final sw = !state.sw;
    LocalStore.setLang(sw ? 'sw' : 'en');
    state = state.copyWith(sw: sw);
  }

  void setLang(bool sw) {
    LocalStore.setLang(sw ? 'sw' : 'en');
    state = state.copyWith(sw: sw);
  }

  void toggleDark() {
    final d = !state.dark;
    LocalStore.setDark(d);
    state = state.copyWith(dark: d);
  }

  void setArea(String id) {
    LocalStore.setAreaId(id);
    state = state.copyWith(areaId: id);
  }

  void addPoints(int n) {
    LocalStore.addPoints(n);
    state = state.copyWith(points: LocalStore.points);
  }
}

final settingsProvider =
    StateNotifierProvider<SettingsNotifier, SettingsState>((_) => SettingsNotifier());
final stringsProvider = Provider<S>((ref) => S(ref.watch(settingsProvider).sw));

/// ── Live Swahili clock (ticks every 20s; period auto-switches hero) ─────────
final clockProvider = StreamProvider<DarTime>((ref) async* {
  yield darTime();
  await for (final _ in Stream.periodic(const Duration(seconds: 20))) {
    yield darTime();
  }
});

/// Manual period override from the hero time-rail (null = auto by clock).
final periodOverrideProvider = StateProvider<DayPeriod?>((_) => null);
final effectivePeriodProvider = Provider<DayPeriod>((ref) {
  final override = ref.watch(periodOverrideProvider);
  if (override != null) return override;
  final t = ref.watch(clockProvider).value ?? darTime();
  return periodOf(t);
});

/// ── Menu data ───────────────────────────────────────────────────────────────
final menuLoadedProvider = FutureProvider<void>((ref) async {
  await ref.watch(menuRepoProvider).load();
});

final dishesProvider = Provider<List<Dish>>((ref) {
  ref.watch(menuLoadedProvider);
  return ref.watch(menuRepoProvider).dishes;
});

final chefsProvider = Provider<List<Chef>>((ref) {
  ref.watch(menuLoadedProvider);
  return ref.watch(menuRepoProvider).chefs;
});

final areasProvider = Provider<List<DeliveryArea>>((ref) {
  ref.watch(menuLoadedProvider);
  return ref.watch(menuRepoProvider).areas;
});

final shopSettingsProvider = StreamProvider<ShopSettings>((ref) async* {
  await ref.watch(menuLoadedProvider.future);
  yield ref.watch(menuRepoProvider).settings;
  await for (final s in ref.watch(menuRepoProvider).watchSettings()) {
    yield s;
  }
});

final dishByIdProvider = Provider.family<Dish?, String>((ref, id) {
  ref.watch(menuLoadedProvider);
  return ref.watch(menuRepoProvider).dishById(id);
});

final chefByIdProvider = Provider.family<Chef?, String>((ref, id) {
  ref.watch(menuLoadedProvider);
  return ref.watch(menuRepoProvider).chefById(id);
});

/// ── Cart ────────────────────────────────────────────────────────────────────
class CartNotifier extends StateNotifier<List<CartItem>> {
  CartNotifier() : super(LocalStore.readCart());
  void _save() => LocalStore.writeCart(state);

  void add(CartItem item) {
    final i = state.indexWhere((e) => e.key == item.key);
    if (i >= 0) {
      state[i].qty = (state[i].qty + item.qty).clamp(1, 20);
      state = [...state];
    } else {
      state = [...state, item];
    }
    _save();
  }

  void setQty(String key, int qty) {
    final i = state.indexWhere((e) => e.key == key);
    if (i < 0) return;
    if (qty <= 0) {
      state = state.where((e) => e.key != key).toList();
    } else {
      state[i].qty = qty.clamp(1, 20);
      state = [...state];
    }
    _save();
  }

  void remove(String key) {
    state = state.where((e) => e.key != key).toList();
    _save();
  }

  void clear() {
    state = [];
    _save();
  }
}

final cartProvider = StateNotifierProvider<CartNotifier, List<CartItem>>((_) => CartNotifier());
final cartCountProvider = Provider<int>((ref) =>
    ref.watch(cartProvider).fold(0, (n, e) => n + e.qty));

final promoProvider = StateProvider<String>((_) => '');

/// Cart totals — promo KARIBU50 = 50% off subtotal (max TSh 5,000), like brief.
/// Also honours the live shop promo (config/shop promoCode/promoOff).
final cartTotalsProvider = Provider<CartTotals>((ref) {
  final items = ref.watch(cartProvider);
  final promo = ref.watch(promoProvider).trim().toUpperCase();
  final shop = ref.watch(shopSettingsProvider).value ?? const ShopSettings();
  final repo = ref.watch(menuRepoProvider);
  var subtotal = 0, count = 0;
  for (final it in items) {
    final d = repo.dishById(it.dishId);
    if (d == null) continue;
    var unit = d.price;
    if (it.variation.isNotEmpty) {
      for (final v in d.variations) {
        if (v.label == it.variation) unit = v.price;
      }
    }
    for (final a in it.addonIds) {
      unit += repo.addons[a]?.price ?? 0;
    }
    subtotal += unit * it.qty;
    count += it.qty;
  }
  final delivery = items.isEmpty ? 0 : shop.deliveryFee;
  var discount = 0;
  if (promo == 'KARIBU50') {
    discount = (subtotal * 0.5).round().clamp(0, 5000);
  } else if (promo.isNotEmpty && promo == shop.promoCode.toUpperCase()) {
    discount = shop.promoOff.clamp(0, subtotal);
  }
  return CartTotals(subtotal: subtotal, delivery: delivery, discount: discount,
      total: subtotal + delivery - discount, count: count);
});

/// ── Favorites ───────────────────────────────────────────────────────────────
class FavoritesNotifier extends StateNotifier<Set<String>> {
  FavoritesNotifier() : super(LocalStore.readFavs());
  void toggle(String id) {
    final next = {...state};
    next.contains(id) ? next.remove(id) : next.add(id);
    state = next;
    LocalStore.writeFavs(next);
  }
}

final favoritesProvider =
    StateNotifierProvider<FavoritesNotifier, Set<String>>((_) => FavoritesNotifier());

/// ── Orders (Hive cache; live stamps via OrderRepository) ────────────────────
class OrdersNotifier extends StateNotifier<List<AppOrder>> {
  OrdersNotifier() : super(LocalStore.readOrders());
  void add(AppOrder o) {
    state = [o, ...state];
    LocalStore.writeOrders(state);
  }

  void refresh() {
    state = LocalStore.readOrders();
  }
}

final ordersProvider = StateNotifierProvider<OrdersNotifier, List<AppOrder>>((_) => OrdersNotifier());

/// ── Checkout draft ──────────────────────────────────────────────────────────
class CheckoutDraft {
  final String areaId, name, phone, landmark, note, payLabel, deliveryMode;
  final int? slot;
  const CheckoutDraft({this.areaId = 'mikocheni', this.name = '', this.phone = '',
    this.landmark = '', this.note = '', this.payLabel = 'Fedha Taslimu',
    this.deliveryMode = 'kawaida', this.slot});
  CheckoutDraft copyWith({String? areaId, String? name, String? phone,
    String? landmark, String? note, String? payLabel, String? deliveryMode, int? slot}) =>
      CheckoutDraft(areaId: areaId ?? this.areaId, name: name ?? this.name,
        phone: phone ?? this.phone, landmark: landmark ?? this.landmark,
        note: note ?? this.note, payLabel: payLabel ?? this.payLabel,
        deliveryMode: deliveryMode ?? this.deliveryMode, slot: slot ?? this.slot);
}

final checkoutProvider = StateProvider<CheckoutDraft>((_) => const CheckoutDraft());
final followedChefsProvider = StateProvider<Set<String>>((_) => {});

import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:hive_flutter/hive_flutter.dart';

import '../../core/utils/swahili_time.dart';
import '../models/models.dart';

/// Whether Firebase actually initialized (see main.dart). When false the app
/// runs fully offline: bundled dishes.json + Hive. Same data, same screens.
bool firebaseReady = false;
FirebaseFirestore? _fs;
FirebaseAuth? _auth;

void bindFirebase(FirebaseFirestore fs, FirebaseAuth auth) {
  _fs = fs;
  _auth = auth;
  firebaseReady = true;
}

/// ── Menu repository ─────────────────────────────────────────────────────────
/// Source of truth: bundled assets/data/dishes.json (ported from web
/// src/data/menu.ts) + live Firestore `config/menu` overrides & `dishImages`
/// (exactly like web cloud.ts). Swap point for Supabase later — see README.
class MenuRepository {
  List<Dish> _dishes = [];
  Map<String, Addon> _addons = {};
  List<Chef> _chefs = [];
  List<DeliveryArea> _areas = [];
  ShopSettings _settings = const ShopSettings();
  bool _loaded = false;

  List<Dish> get dishes => _dishes;
  Map<String, Addon> get addons => _addons;
  List<Chef> get chefs => _chefs;
  List<DeliveryArea> get areas => _areas;
  ShopSettings get settings => _settings;
  Dish? dishById(String id) {
    for (final d in _dishes) {
      if (d.id == id) return d;
    }
    return null;
  }

  Chef? chefById(String id) {
    for (final c in _chefs) {
      if (c.id == id) return c;
    }
    return null;
  }

  DeliveryArea? areaById(String id) {
    for (final a in _areas) {
      if (a.id == id) return a;
    }
    return null;
  }

  Future<void> load() async {
    if (_loaded) return;
    final raw = await rootBundle.loadString('assets/data/dishes.json');
    final j = jsonDecode(raw) as Map<String, dynamic>;
    _dishes = ((j['dishes'] as List?) ?? []).map((e) => Dish.fromJson(e as Map<String, dynamic>)).toList();
    _chefs = ((j['chefs'] as List?) ?? []).map((e) => Chef.fromJson(e as Map<String, dynamic>)).toList();
    _addons = {
      for (final e in ((j['addons'] as Map?) ?? {}).values)
        (e as Map<String, dynamic>)['id'] as String: Addon.fromJson(e),
    };
    final rawAreas = await rootBundle.loadString('assets/data/areas.json');
    _areas = ((jsonDecode(rawAreas) as List?) ?? [])
        .map((e) => DeliveryArea.fromJson(e as Map<String, dynamic>)).toList()
      ..sort((a, b) => a.name.compareTo(b.name));
    _loaded = true;
    // Live overrides from Firestore (best-effort; offline keeps bundled menu).
    if (firebaseReady && _fs != null) {
      try {
        final shop = await _fs!.doc('config/shop').get().timeout(const Duration(seconds: 4));
        if (shop.exists && shop.data() != null) {
          _settings = ShopSettings.fromJson(shop.data()!);
        }
        final menu = await _fs!.doc('config/menu').get().timeout(const Duration(seconds: 4));
        if (menu.exists && menu.data() != null) _applyMenuDoc(menu.data()!);
        final imgs = await _fs!.collection('dishImages').get().timeout(const Duration(seconds: 4));
        for (final d in imgs.docs) {
          final url = d.data()['image'] as String?;
          final cur = dishById(d.id);
          if (url != null && cur != null) {
            _dishes[_dishes.indexOf(cur)] = cur.copyWith(image: url);
          }
        }
      } catch (_) {
        /* offline — bundled menu stays */
      }
    }
  }

  void _applyMenuDoc(Map<String, dynamic> doc) {
    final overrides = (doc['overrides'] as Map?) ?? {};
    final hidden = ((doc['hidden'] as List?) ?? []).map((e) => '$e').toSet();
    for (final entry in overrides.entries) {
      final cur = dishById(entry.key);
      final p = entry.value as Map?;
      if (cur == null || p == null) continue;
      _dishes[_dishes.indexOf(cur)] = cur.copyWith(
        price: (p['price'] as num?)?.toInt(),
        name: p['name']?['sw'] as String?,
        prepMinutes: (p['minutes'] as num?)?.toInt(),
      );
    }
    _dishes = _dishes.where((d) => !hidden.contains(d.id)).toList();
  }

  /// Live settings stream (config/shop) — admin edits on web appear here too.
  Stream<ShopSettings> watchSettings() {
    if (!firebaseReady || _fs == null) return Stream.value(_settings);
    return _fs!.doc('config/shop').snapshots().map((s) {
      if (s.exists && s.data() != null) _settings = ShopSettings.fromJson(s.data()!);
      return _settings;
    });
  }
}

/// ── Cart + favorites (Hive) ─────────────────────────────────────────────────
class LocalStore {
  static const _cartBox = 'cart';
  static const _favBox = 'favs';
  static const _setBox = 'settings';
  static const _ordersBox = 'orders';

  static Future<void> init() async {
    await Hive.initFlutter();
    await Hive.openBox(_cartBox);
    await Hive.openBox(_favBox);
    await Hive.openBox(_setBox);
    await Hive.openBox(_ordersBox);
  }

  static Box get _cart => Hive.box(_cartBox);
  static Box get _favs => Hive.box(_favBox);
  static Box get _set => Hive.box(_setBox);
  static Box get _orders => Hive.box(_ordersBox);

  static List<CartItem> readCart() {
    final raw = _cart.get('items') as String?;
    if (raw == null) return [];
    try {
      return (jsonDecode(raw) as List)
          .map((e) => CartItem.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return [];
    }
  }

  static void writeCart(List<CartItem> items) =>
      _cart.put('items', jsonEncode(items.map((e) => e.toJson()).toList()));

  static Set<String> readFavs() =>
      ((_favs.get('ids') as List?) ?? []).map((e) => '$e').toSet();
  static void writeFavs(Set<String> ids) => _favs.put('ids', ids.toList());

  static List<AppOrder> readOrders() => decodeOrders(_orders.get('list') as String? ?? '[]');
  static void writeOrders(List<AppOrder> orders) =>
      _orders.put('list', encodeOrders(orders));

  static bool get onboarded => _set.get('onboarded') == true;
  static void setOnboarded() => _set.put('onboarded', true);
  static String get lang => _set.get('lang') as String? ?? 'sw';
  static void setLang(String l) => _set.put('lang', l);
  static bool get dark => _set.get('dark') == true;
  static void setDark(bool v) => _set.put('dark', v);
  static String get areaId => _set.get('areaId') as String? ?? 'mikocheni';
  static void setAreaId(String id) => _set.put('areaId', id);
  static int get points => (_set.get('points') as num?)?.toInt() ?? 240;
  static void addPoints(int n) => _set.put('points', points + n);
}

/// ── Orders repository ───────────────────────────────────────────────────────
/// Writes match firestore.rules EXACTLY:
///  • orders/{id}: keysOnly [id, createdAt, lines, totals, promo, areaId, slot,
///    pay, sentAt, receivedAt, cancelledAt], pay ∈ {cash, lipa},
///    totals.total == subtotal + delivery − discount.
///  • orderContacts/{id}: keysOnly [name, phone, landmark] (PII kept apart).
///  • orders/{id}/messages/{msgId}: keysOnly [from, text, at].
/// Reads: public get by id (anyone), list only for staff — so the app keeps
/// the customer's own orders in Hive and re-reads its order by id live.
class OrderRepository {
  final MenuRepository menu;
  OrderRepository(this.menu);

  Future<AppOrder> placeOrder({
    required List<CartItem> items,
    required CartTotals totals,
    required String promo,
    required String areaId,
    required int? slot,
    required String pay, // cash | lipa
    required String payLabel,
    required String name,
    required String phone,
    required String landmark,
    required String deliveryMode,
  }) async {
    final lines = items.map((it) {
      final d = menu.dishById(it.dishId);
      final unit = _unitPrice(it);
      return OrderLine(
        id: it.dishId, name: d?.name ?? it.dishId, nameEn: d?.nameEn ?? it.dishId,
        qty: it.qty, unit: unit, addonIds: it.addonIds, note: it.note);
    }).toList();
    final order = AppOrder(
      id: newOrderId(), createdAt: DateTime.now().millisecondsSinceEpoch,
      lines: lines, totals: totals, promo: promo, areaId: areaId, pay: pay,
      payLabel: payLabel, slot: slot, name: name, phone: phone,
      landmark: landmark, deliveryMode: deliveryMode,
      sentAt: DateTime.now().millisecondsSinceEpoch);
    if (firebaseReady && _fs != null) {
      try {
        await _fs!.doc('orders/${order.id}').set(order.toPublicJson());
        await _fs!.doc('orderContacts/${order.id}').set(order.toContactJson());
      } catch (_) {
        /* offline: order lives in Hive, syncs next launch (see syncPending) */
      }
    }
    final all = LocalStore.readOrders()..insert(0, order);
    LocalStore.writeOrders(all);
    return order;
  }

  int _unitPrice(CartItem it) {
    final d = menu.dishById(it.dishId);
    if (d == null) return 0;
    var p = d.price;
    if (it.variation.isNotEmpty) {
      for (final v in d.variations) {
        if (v.label == it.variation) p = v.price;
      }
    }
    for (final a in it.addonIds) {
      p += menu.addons[a]?.price ?? 0;
    }
    return p;
  }

  /// Live progress for one order (Firestore stamps + arithmetic, like web).
  Stream<OrderProgress> watchProgress(AppOrder order) async* {
    var current = order;
    yield _progressOf(current);
    if (!firebaseReady || _fs == null) {
      // Offline: tick locally so the tracker still animates.
      while (true) {
        await Future<void>.delayed(const Duration(seconds: 5));
        yield _progressOf(current);
      }
    }
    await for (final snap in _fs!.doc('orders/${order.id}').snapshots()) {
      final d = snap.data();
      if (d != null) {
        current = AppOrder.fromLocalJson({...order.toLocalJson(), ...d});
      }
      yield _progressOf(current);
    }
  }

  OrderProgress _progressOf(AppOrder o) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final prep = _prepMinutes(o);
    final ride = menu.areaById(o.areaId)?.rideMinutes ?? 12;
    final sent = o.sentAt ?? now;
    final eta = o.slot != null && o.slot! > sent + (prep + ride) * 60000
        ? o.slot!
        : sent + (prep + ride) * 60000;
    final roadFrom = eta - ride * 60000;
    final cookFrom = roadFrom - prep * 60000;
    final road = ((now - roadFrom) / (ride * 60000)).clamp(0.0, 1.0);
    final stage = o.isCancelled
        ? OrderStage.cancelled
        : o.isReceived
            ? OrderStage.received
            : o.sentAt == null
                ? OrderStage.saved
                : now < cookFrom
                    ? OrderStage.scheduled
                    : now < roadFrom
                        ? OrderStage.cooking
                        : now < eta
                            ? OrderStage.road
                            : OrderStage.due;
    return OrderProgress(
        stage: stage == OrderStage.received ? OrderStage.received : stage,
        road: stage == OrderStage.received ? 1.0 : road,
        eta: eta, cookFrom: cookFrom, roadFrom: roadFrom);
  }

  int _prepMinutes(AppOrder o) {
    var m = 0;
    for (final l in o.lines) {
      final d = menu.dishById(l.id);
      if (d != null && d.prepMinutes > m) m = d.prepMinutes;
    }
    final count = o.totals.count;
    return m + (count > 1 ? (count - 1) * 2 : 0).clamp(0, 20);
  }

  Future<void> markReceived(AppOrder o) async {
    if (firebaseReady && _fs != null) {
      try {
        await _fs!.doc('orders/${o.id}').update(
            {'receivedAt': DateTime.now().millisecondsSinceEpoch});
      } catch (_) {}
    }
    _updateLocal(o.id, (x) => AppOrder.fromLocalJson(
        {...x.toLocalJson(), 'receivedAt': DateTime.now().millisecondsSinceEpoch}));
  }

  Future<void> cancel(AppOrder o) async {
    if (firebaseReady && _fs != null) {
      try {
        await _fs!.doc('orders/${o.id}').update(
            {'cancelledAt': DateTime.now().millisecondsSinceEpoch});
      } catch (_) {}
    }
    _updateLocal(o.id, (x) => AppOrder.fromLocalJson(
        {...x.toLocalJson(), 'cancelledAt': DateTime.now().millisecondsSinceEpoch}));
  }

  void _updateLocal(String id, AppOrder Function(AppOrder) f) {
    final all = LocalStore.readOrders();
    final i = all.indexWhere((e) => e.id == id);
    if (i >= 0) {
      all[i] = f(all[i]);
      LocalStore.writeOrders(all);
    }
  }

  /// Chat with the kitchen (orders/{id}/messages) — same shape as web.
  Stream<List<Map<String, dynamic>>> watchMessages(String orderId) {
    if (!firebaseReady || _fs == null) return Stream.value([]);
    return _fs!
        .collection('orders/$orderId/messages')
        .orderBy('at')
        .snapshots()
        .map((s) => s.docs.map((d) => d.data()).toList());
  }

  Future<void> sendMessage(String orderId, String text) async {
    if (!firebaseReady || _fs == null) return;
    await _fs!.collection('orders/$orderId/messages').add({
      'from': 'customer', 'text': text, 'at': DateTime.now().millisecondsSinceEpoch,
    });
  }
}

/// ── Auth (Firebase Auth — Google + anonymous guest) ─────────────────────────
class AuthRepository {
  User? get user => _auth?.currentUser;
  bool get isSignedIn => user != null;

  Future<void> signInAnonymously() async {
    if (_auth == null) return;
    try {
      await _auth!.signInAnonymously();
    } catch (_) {}
  }

  Future<void> signInWithGoogle() async {
    if (_auth == null) return;
    final google = GoogleSignIn();
    final account = await google.signIn();
    if (account == null) return;
    final auth = await account.authentication;
    final cred = GoogleAuthProvider.credential(
        idToken: auth.idToken, accessToken: auth.accessToken);
    await _auth!.signInWithCredential(cred);
  }

  Future<void> signOut() async {
    try {
      await GoogleSignIn().signOut();
    } catch (_) {}
    await _auth?.signOut();
  }
}

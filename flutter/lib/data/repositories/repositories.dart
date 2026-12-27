import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:hive_flutter/hive_flutter.dart';

import '../../firebase_options.dart';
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
  List<Dish> _baseDishes = [];
  List<Dish> _dishes = [];
  Map<String, Addon> _addons = {};
  List<Chef> _chefs = [];
  List<DeliveryArea> _areas = [];
  ShopSettings _settings = const ShopSettings();
  bool _bundleLoaded = false;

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

  static const Set<String> _phases = {'asubuhi', 'mchana', 'jioni', 'usiku'};
  static const Set<String> _categories = {'vitafunwa', 'choma', 'wali', 'mchuzi', 'maalum', 'vinywaji'};
  static final RegExp _dishId = RegExp(r'^[A-Za-z0-9_-]{1,60}$');
  static final RegExp _cloudinaryUrl =
      RegExp(r'^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/[A-Za-z0-9_./?=&%:-]+$');

  Future<T?> _attempt<T>(Future<T> Function() run, Duration timeout) async {
    try {
      return await run().timeout(timeout);
    } catch (_) {
      return null;
    }
  }

  Map<String, dynamic> _asMap(Object? v) {
    if (v is Map<String, dynamic>) return v;
    if (v is Map) return v.map((k, val) => MapEntry('$k', val));
    return const {};
  }

  String _str(Object? v, [String fallback = '']) => v is String ? v : fallback;

  int? _int(Object? v) => v is num && v.isFinite ? v.round() : null;

  List<String> _strings(Object? v) => v is List ? v.whereType<String>().toList() : const [];

  List<String> _biText(Object? v, [String fallbackSw = '', String fallbackEn = '']) {
    final m = _asMap(v);
    final sw = _str(m['sw'], fallbackSw).trim();
    final en = _str(m['en'], fallbackEn).trim();
    return [sw.isEmpty ? fallbackSw : sw, en.isEmpty ? fallbackEn : en];
  }

  List<String> _ingredients(Object? v, [List<String> fallback = const []]) {
    if (v is! Map) return fallback;
    final m = _asMap(v);
    final sw = _strings(m['sw']);
    final en = _strings(m['en']);
    if (sw.isNotEmpty) return sw;
    if (en.isNotEmpty) return en;
    return fallback;
  }

  bool _isStoredImage(String v) {
    if (v.startsWith('data:image/')) return v.length <= 900000;
    return v.length <= 500 && _cloudinaryUrl.hasMatch(v);
  }

  Future<void> load() async {
    if (!_bundleLoaded) {
      final raw = await rootBundle.loadString('assets/data/dishes.json');
      final j = jsonDecode(raw) as Map<String, dynamic>;
      _baseDishes = ((j['dishes'] as List?) ?? [])
          .map((e) => Dish.fromJson(_asMap(e)))
          .toList();
      _chefs = ((j['chefs'] as List?) ?? [])
          .map((e) => Chef.fromJson(_asMap(e)))
          .toList();
      _addons = {
        for (final e in ((j['addons'] as Map?) ?? const {}).values)
          _asMap(e)['id'] as String: Addon.fromJson(_asMap(e)),
      };
      final rawAreas = await rootBundle.loadString('assets/data/areas.json');
      _areas = ((jsonDecode(rawAreas) as List?) ?? [])
          .map((e) => DeliveryArea.fromJson(_asMap(e)))
          .toList()
        ..sort((a, b) => a.name.compareTo(b.name));
      _bundleLoaded = true;
    }

    _dishes = List<Dish>.of(_baseDishes);
    _settings = const ShopSettings();

    // Live overrides, custom dishes and photos from Firestore. Runs on every
    // refresh; when Firebase is not ready the bundled menu stays untouched.
    if (firebaseReady && _fs != null) {
      final fs = _fs!;
      const wait = Duration(seconds: 5);
      final shopF = _attempt(() => fs.doc('config/shop').get(), wait);
      final menuF = _attempt(() => fs.doc('config/menu').get(), wait);
      final imgsF = _attempt(() => fs.collection('dishImages').get(), wait);
      final shop = await shopF;
      final menu = await menuF;
      final imgs = await imgsF;

      final shopData = shop?.data();
      if (shop != null && shop.exists && shopData != null) {
        _settings = ShopSettings.fromJson(shopData);
      }
      final menuData = menu?.data();
      if (menu != null && menu.exists && menuData != null) {
        _applyMenuDoc(menuData);
      }
      if (imgs != null) {
        final index = <String, int>{
          for (var i = 0; i < _dishes.length; i++) _dishes[i].id: i,
        };
        for (final doc in imgs.docs) {
          final url = doc.data()['image'];
          final at = index[doc.id];
          if (at != null && url is String && _isStoredImage(url)) {
            _dishes[at] = _dishes[at].copyWith(image: url);
          }
        }
      }
    }
  }

  Dish _applyOverride(Dish base, Map<String, dynamic> p) {
    final name = _biText(p['name'], base.name, base.nameEn);
    final desc = _biText(p['desc'], base.description, base.description);
    final fact = _biText(p['fact'], base.storyLine, base.storyLine);
    final cat = _str(p['cat']);
    final when = _strings(p['when']).where(_phases.contains).toList();
    final spice = _int(p['spice']);
    final descText = desc[0].isNotEmpty ? desc[0] : desc[1];
    final factText = fact[0].isNotEmpty ? fact[0] : fact[1];
    return base.copyWith(
      name: name[0].isEmpty ? null : name[0],
      nameEn: name[1].isEmpty ? null : name[1],
      description: descText.isEmpty ? null : descText,
      storyLine: factText.isEmpty ? null : factText,
      ingredients: p.containsKey('ingredients') ? _ingredients(p['ingredients'], base.ingredients) : null,
      price: _int(p['price']),
      prepMinutes: _int(p['minutes']),
      kcal: _int(p['kcal']),
      spice: spice == null ? null : spice.clamp(0, 3).toInt(),
      category: _categories.contains(cat) ? cat : null,
      periods: when.isEmpty ? null : when,
      extras: p.containsKey('addons') ? _strings(p['addons']) : null,
      allergens: p.containsKey('allergens') ? _strings(p['allergens']) : null,
    );
  }

  Dish? _customDish(Map<String, dynamic> raw) {
    final id = _str(raw['id']).trim();
    if (!_dishId.hasMatch(id)) return null;
    final name = _biText(raw['name']);
    if (name[0].isEmpty || name[1].isEmpty) return null;
    final desc = _biText(raw['desc']);
    final fact = _biText(raw['fact']);
    final cat = _str(raw['cat']);
    final when = _strings(raw['when']).where(_phases.contains).toList();
    final descText = desc[0].isNotEmpty ? desc[0] : desc[1];
    final factText = fact[0].isNotEmpty ? fact[0] : fact[1];
    final spice = _int(raw['spice']) ?? 1;
    final prep = _int(raw['minutes']) ?? 15;
    return Dish(
      id: id,
      name: name[0],
      nameEn: name[1],
      storyLine: factText,
      description: descText,
      ingredients: _ingredients(raw['ingredients']),
      price: _int(raw['price']) ?? 0,
      image: '',
      periods: when.isEmpty ? const ['mchana', 'jioni'] : when,
      category: _categories.contains(cat) ? cat : 'choma',
      chefId: 'asha',
      rating: 4.6,
      kcal: _int(raw['kcal']) ?? 0,
      prepMinutes: prep < 1 ? 15 : prep,
      spice: spice.clamp(0, 3).toInt(),
      extras: _strings(raw['addons']),
      isPopular: false,
      allergens: _strings(raw['allergens']),
    );
  }

  void _applyMenuDoc(Map<String, dynamic> doc) {
    final overrides = _asMap(doc['overrides']);
    final hidden = (doc['hidden'] is List ? (doc['hidden'] as List).map((e) => '$e').toSet() : <String>{});
    final custom = doc['custom'] is List ? doc['custom'] as List : const [];
    final next = <Dish>[];
    final seen = <String>{};
    for (final base in _baseDishes) {
      final patch = _asMap(overrides[base.id]);
      next.add(patch.isEmpty ? base : _applyOverride(base, patch));
      seen.add(base.id);
    }
    for (final raw in custom.take(100)) {
      if (raw is! Map) continue;
      final d = _customDish(_asMap(raw));
      if (d == null || seen.contains(d.id)) continue;
      seen.add(d.id);
      next.add(d);
    }
    _dishes = next.where((d) => !hidden.contains(d.id)).toList();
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
class AuthRepository extends ChangeNotifier {
  User? get user => _auth?.currentUser;
  bool get isSignedIn => user != null;

  Future<void> signInAnonymously() async {
    if (_auth == null) return;
    try {
      await _auth!.signInAnonymously();
      notifyListeners();
    } catch (_) {}
  }

  /// Returns false when the customer closes the Google account picker.
  Future<bool> signInWithGoogle() async {
    if (_auth == null) throw StateError('firebase_unavailable');
    final google = GoogleSignIn(serverClientId: DefaultFirebaseOptions.googleServerClientId);
    final account = await google.signIn();
    if (account == null) return false;
    final auth = await account.authentication;
    final token = auth.idToken;
    if (token == null || token.isEmpty) throw StateError('google_no_id_token');
    final cred = GoogleAuthProvider.credential(
        idToken: token, accessToken: auth.accessToken);
    await _auth!.signInWithCredential(cred);
    notifyListeners();
    return true;
  }

  Future<void> signOut() async {
    try {
      await GoogleSignIn(serverClientId: DefaultFirebaseOptions.googleServerClientId).signOut();
    } catch (_) {}
    await _auth?.signOut();
    notifyListeners();
  }
}

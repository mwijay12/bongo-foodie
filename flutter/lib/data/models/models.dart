import 'dart:convert';

/// ── Dish ────────────────────────────────────────────────────────────────────
class PriceOption {
  final String label;
  final int price;
  const PriceOption({required this.label, required this.price});
  factory PriceOption.fromJson(Map<String, dynamic> j) =>
      PriceOption(label: j['label'] as String? ?? '', price: (j['price'] as num?)?.toInt() ?? 0);
  Map<String, dynamic> toJson() => {'label': label, 'price': price};
}

class Dish {
  final String id;
  final String name; // Swahili (primary)
  final String nameEn;
  final String storyLine;
  final String description;
  final List<String> ingredients;
  final int price;
  final String image; // asset path or http(s) url or data: url
  final List<String> periods; // asubuhi|mchana|jioni|usiku
  final String category;
  final String chefId;
  final double rating;
  final int kcal;
  final int prepMinutes;
  final int spice; // 0..3
  final List<PriceOption> variations;
  final List<String> extras; // addon ids
  final bool isPopular;
  final List<String> allergens;

  const Dish({
    required this.id, required this.name, required this.nameEn,
    required this.storyLine, required this.description,
    required this.ingredients, required this.price, required this.image,
    required this.periods, required this.category, required this.chefId,
    required this.rating, required this.kcal, required this.prepMinutes,
    this.spice = 1, this.variations = const [], this.extras = const [],
    this.isPopular = false, this.allergens = const [],
  });

  String nameFor(bool sw) => sw ? name : nameEn;
  bool suits(String periodId) => periods.contains(periodId);
  int get reviews => (rating * 67).round() + 120;

  factory Dish.fromJson(Map<String, dynamic> j) => Dish(
        id: j['id'] as String,
        name: j['name'] as String? ?? '',
        nameEn: j['nameEn'] as String? ?? j['name'] as String? ?? '',
        storyLine: j['storyLine'] as String? ?? '',
        description: j['description'] as String? ?? '',
        ingredients: ((j['ingredients'] as List?) ?? []).map((e) => '$e').toList(),
        price: (j['price'] as num?)?.toInt() ?? 0,
        image: j['image'] as String? ?? '',
        periods: ((j['periods'] as List?) ?? []).map((e) => '$e').toList(),
        category: j['category'] as String? ?? 'vitafunwa',
        chefId: j['chefId'] as String? ?? 'asha',
        rating: (j['rating'] as num?)?.toDouble() ?? 4.5,
        kcal: (j['kcal'] as num?)?.toInt() ?? 0,
        prepMinutes: (j['prepMinutes'] as num?)?.toInt() ?? 15,
        spice: (j['spice'] as num?)?.toInt() ?? 1,
        variations: ((j['variations'] as List?) ?? [])
            .map((e) => PriceOption.fromJson(e as Map<String, dynamic>)).toList(),
        extras: ((j['extras'] as List?) ?? []).map((e) => '$e').toList(),
        isPopular: j['isPopular'] as bool? ?? false,
        allergens: ((j['allergens'] as List?) ?? []).map((e) => '$e').toList(),
      );

  Map<String, dynamic> toJson() => {
        'id': id, 'name': name, 'nameEn': nameEn, 'storyLine': storyLine,
        'description': description, 'ingredients': ingredients, 'price': price,
        'image': image, 'periods': periods, 'category': category,
        'chefId': chefId, 'rating': rating, 'kcal': kcal,
        'prepMinutes': prepMinutes, 'spice': spice,
        'variations': variations.map((v) => v.toJson()).toList(),
        'extras': extras, 'isPopular': isPopular, 'allergens': allergens,
      };

  /// Apply a Firestore config/menu override patch (web sanitizeDish-lite).
  Dish copyWith({
    int? price,
    String? name,
    String? nameEn,
    String? storyLine,
    String? description,
    List<String>? ingredients,
    String? image,
    List<String>? periods,
    String? category,
    String? chefId,
    int? kcal,
    int? prepMinutes,
    int? spice,
    List<String>? extras,
    bool? isPopular,
    List<String>? allergens,
  }) => Dish(
        id: id, name: name ?? this.name, nameEn: nameEn ?? this.nameEn,
        storyLine: storyLine ?? this.storyLine,
        description: description ?? this.description,
        ingredients: ingredients ?? this.ingredients,
        price: price ?? this.price, image: image ?? this.image,
        periods: periods ?? this.periods, category: category ?? this.category,
        chefId: chefId ?? this.chefId, rating: rating,
        kcal: kcal ?? this.kcal, prepMinutes: prepMinutes ?? this.prepMinutes,
        spice: spice ?? this.spice, variations: variations,
        extras: extras ?? this.extras,
        isPopular: isPopular ?? this.isPopular,
        allergens: allergens ?? this.allergens,
      );
}

class Addon {
  final String id, name, nameEn;
  final int price;
  const Addon({required this.id, required this.name, required this.nameEn, required this.price});
  String nameFor(bool sw) => sw ? name : nameEn;
  factory Addon.fromJson(Map<String, dynamic> j) => Addon(
        id: j['id'] as String, name: j['name'] as String? ?? '',
        nameEn: j['nameEn'] as String? ?? j['name'] as String? ?? '',
        price: (j['price'] as num?)?.toInt() ?? 0);
}

class Chef {
  final String id, name, avatar, specialty, bio;
  final double rating;
  final int dishesCount;
  const Chef({required this.id, required this.name, required this.avatar,
    required this.specialty, required this.rating, required this.bio, required this.dishesCount});
  factory Chef.fromJson(Map<String, dynamic> j) => Chef(
        id: j['id'] as String, name: j['name'] as String? ?? '',
        avatar: j['avatar'] as String? ?? '', specialty: j['specialty'] as String? ?? '',
        rating: (j['rating'] as num?)?.toDouble() ?? 4.5,
        bio: j['bio'] as String? ?? '', dishesCount: (j['dishesCount'] as num?)?.toInt() ?? 0);
}

class DeliveryArea {
  final String id, name, district;
  final double km, lat, lng;
  const DeliveryArea({required this.id, required this.name, required this.district, required this.km,
    this.lat = -6.8174, this.lng = 39.2803});
  factory DeliveryArea.fromJson(Map<String, dynamic> j) => DeliveryArea(
        id: j['id'] as String, name: j['name'] as String? ?? '',
        district: j['district'] as String? ?? '', km: (j['km'] as num?)?.toDouble() ?? 0,
        lat: (j['lat'] as num?)?.toDouble() ?? -6.8174,
        lng: (j['lng'] as num?)?.toDouble() ?? 39.2803);
  /// Motorbike pace ~23 km/h + handover (same as web rideMinutes).
  int get rideMinutes => (4 + km * 2.6).round();
}

/// Shop settings — mirrors Firestore config/shop (web DEFAULT_SETTINGS).
class ShopSettings {
  final int deliveryFee, promoOff, openHour, closeHour;
  final String promoCode, phone, phoneLabel, whatsapp, email, kitchen;
  final Map<String, String> tills;
  const ShopSettings({
    this.deliveryFee = 3000, this.promoCode = 'KARIBU2000', this.promoOff = 2000,
    this.openHour = 8, this.closeHour = 22, this.phone = '+255790942616',
    this.phoneLabel = '+255 790 942 616', this.whatsapp = '255790942616',
    this.email = 'info@tanzaniareach.com', this.kitchen = 'Kijitonyama, Kinondoni',
    this.tills = const {'mpesa': '556677', 'tigo': '223344', 'airtel': '889900', 'halo': '112233'},
  });
  factory ShopSettings.fromJson(Map<String, dynamic> j) => ShopSettings(
        deliveryFee: (j['deliveryFee'] as num?)?.toInt() ?? 3000,
        promoCode: j['promoCode'] as String? ?? 'KARIBU2000',
        promoOff: (j['promoOff'] as num?)?.toInt() ?? 2000,
        openHour: (j['openHour'] as num?)?.toInt() ?? 8,
        closeHour: (j['closeHour'] as num?)?.toInt() ?? 22,
        phone: j['phone'] as String? ?? '+255790942616',
        phoneLabel: j['phoneLabel'] as String? ?? '+255 790 942 616',
        whatsapp: j['whatsapp'] as String? ?? '255790942616',
        email: j['email'] as String? ?? 'info@tanzaniareach.com',
        kitchen: j['kitchen'] as String? ?? 'Kijitonyama, Kinondoni',
        tills: (j['tills'] as Map?)?.map((k, v) => MapEntry('$k', '$v')) ??
            const {'mpesa': '556677', 'tigo': '223344', 'airtel': '889900', 'halo': '112233'},
      );
  Map<String, dynamic> toJson() => {
        'deliveryFee': deliveryFee, 'promoCode': promoCode, 'promoOff': promoOff,
        'openHour': openHour, 'closeHour': closeHour, 'phone': phone,
        'phoneLabel': phoneLabel, 'whatsapp': whatsapp, 'email': email,
        'kitchen': kitchen, 'tills': tills,
      };
}

/// ── Cart ────────────────────────────────────────────────────────────────────
class CartItem {
  final String dishId;
  final String variation; // '' = default
  final List<String> addonIds;
  final String note;
  int qty;
  CartItem({required this.dishId, this.variation = '', this.addonIds = const [],
    this.note = '', this.qty = 1});
  String get key => [dishId, variation, ([...addonIds]..sort()).join('+'), note.trim()].join('|');
  Map<String, dynamic> toJson() => {'dishId': dishId, 'variation': variation,
    'addonIds': addonIds, 'note': note, 'qty': qty};
  factory CartItem.fromJson(Map<String, dynamic> j) => CartItem(
        dishId: j['dishId'] as String, variation: j['variation'] as String? ?? '',
        addonIds: ((j['addonIds'] as List?) ?? []).map((e) => '$e').toList(),
        note: j['note'] as String? ?? '', qty: (j['qty'] as num?)?.toInt() ?? 1);
}

class CartTotals {
  final int subtotal, delivery, discount, total, count;
  const CartTotals({required this.subtotal, required this.delivery,
    required this.discount, required this.total, required this.count});
  static const empty = CartTotals(subtotal: 0, delivery: 0, discount: 0, total: 0, count: 0);
}

/// ── Orders (Firestore shape = web Order, split contact doc) ────────────────
class OrderLine {
  final String id, name, nameEn, note;
  final int qty, unit;
  final List<String> addonIds;
  const OrderLine({required this.id, required this.name, required this.nameEn,
    required this.qty, required this.unit, this.addonIds = const [], this.note = ''});
  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'nameEn': nameEn,
    'qty': qty, 'unit': unit, 'addonIds': addonIds, 'note': note};
  factory OrderLine.fromJson(Map<String, dynamic> j) => OrderLine(
        id: j['id'] as String? ?? '', name: j['name'] as String? ?? '',
        nameEn: j['nameEn'] as String? ?? '', qty: (j['qty'] as num?)?.toInt() ?? 0,
        unit: (j['unit'] as num?)?.toInt() ?? 0,
        addonIds: ((j['addonIds'] as List?) ?? []).map((e) => '$e').toList(),
        note: j['note'] as String? ?? '');
}

class AppOrder {
  final String id;
  final int createdAt;
  final List<OrderLine> lines;
  final CartTotals totals;
  final String promo, areaId, pay; // pay: cash|lipa (Firestore rule)
  final String payLabel; // M-Pesa / Airtel Money / Mixx / Kadi / Fedha Taslimu
  final int? slot;
  final int? sentAt, receivedAt, cancelledAt;
  // Contact (separate Firestore doc orderContacts/{id} — never on public order)
  final String name, phone, landmark;
  final String deliveryMode; // haraka|kawaida|chukua
  const AppOrder({required this.id, required this.createdAt, required this.lines,
    required this.totals, required this.promo, required this.areaId, required this.pay,
    this.payLabel = '', this.slot, this.sentAt, this.receivedAt, this.cancelledAt,
    this.name = '', this.phone = '', this.landmark = '', this.deliveryMode = 'kawaida'});

  bool get isCancelled => cancelledAt != null;
  bool get isReceived => receivedAt != null;
  bool get isSent => sentAt != null;

  /// Public doc written to Firestore `orders/{id}` — keys MUST match firestore.rules validOrder().
  Map<String, dynamic> toPublicJson() => {
        'id': id, 'createdAt': createdAt,
        'lines': lines.map((l) => l.toJson()).toList(),
        'totals': {'subtotal': totals.subtotal, 'delivery': totals.delivery,
          'discount': totals.discount, 'total': totals.total, 'count': totals.count},
        'promo': promo, 'areaId': areaId, 'slot': slot, 'pay': pay,
        'sentAt': null, 'receivedAt': null, 'cancelledAt': null,
      };
  Map<String, dynamic> toContactJson() => {'name': name, 'phone': phone, 'landmark': landmark};

  Map<String, dynamic> toLocalJson() => {...toPublicJson(),
    'sentAt': sentAt, 'receivedAt': receivedAt, 'cancelledAt': cancelledAt,
    'name': name, 'phone': phone, 'landmark': landmark, 'payLabel': payLabel,
    'deliveryMode': deliveryMode};

  factory AppOrder.fromLocalJson(Map<String, dynamic> j) => AppOrder(
        id: j['id'] as String? ?? '', createdAt: (j['createdAt'] as num?)?.toInt() ?? 0,
        lines: ((j['lines'] as List?) ?? []).map((e) => OrderLine.fromJson(e as Map<String, dynamic>)).toList(),
        totals: CartTotals(
          subtotal: (j['totals']?['subtotal'] as num?)?.toInt() ?? 0,
          delivery: (j['totals']?['delivery'] as num?)?.toInt() ?? 0,
          discount: (j['totals']?['discount'] as num?)?.toInt() ?? 0,
          total: (j['totals']?['total'] as num?)?.toInt() ?? 0,
          count: (j['totals']?['count'] as num?)?.toInt() ?? 0),
        promo: j['promo'] as String? ?? '', areaId: j['areaId'] as String? ?? '',
        pay: j['pay'] as String? ?? 'cash', payLabel: j['payLabel'] as String? ?? '',
        slot: (j['slot'] as num?)?.toInt(), sentAt: (j['sentAt'] as num?)?.toInt(),
        receivedAt: (j['receivedAt'] as num?)?.toInt(), cancelledAt: (j['cancelledAt'] as num?)?.toInt(),
        name: j['name'] as String? ?? '', phone: j['phone'] as String? ?? '',
        landmark: j['landmark'] as String? ?? '', deliveryMode: j['deliveryMode'] as String? ?? 'kawaida');
}

enum OrderStage { saved, scheduled, cooking, road, due, received, cancelled }

class OrderProgress {
  final OrderStage stage;
  final double road; // 0..1
  final int eta, cookFrom, roadFrom;
  const OrderProgress({required this.stage, required this.road,
    required this.eta, required this.cookFrom, required this.roadFrom});
}

String newOrderId() {
  const alphabet = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  final b = List<int>.generate(6, (_) => DateTime.now().microsecondsSinceEpoch % 32 + DateTime.now().millisecond);
  return 'BF-${b.map((v) => alphabet[v % alphabet.length]).join()}';
}

String encodeOrders(List<AppOrder> orders) =>
    jsonEncode(orders.map((o) => o.toLocalJson()).toList());
List<AppOrder> decodeOrders(String s) {
  try {
    final list = jsonDecode(s) as List;
    return list.map((e) => AppOrder.fromLocalJson(e as Map<String, dynamic>)).toList();
  } catch (_) {
    return [];
  }
}

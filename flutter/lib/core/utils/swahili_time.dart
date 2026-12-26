/// "SAA YA KISWAHILI" — the signature time engine.
/// Ported from the web app (src/lib/time.ts). Dar es Salaam is UTC+3, no DST.
enum DayPeriod { asubuhi, mchana, jioni, usiku }

extension DayPeriodX on DayPeriod {
  String get id => name;
  String get labelSw => switch (this) {
        DayPeriod.asubuhi => 'Asubuhi',
        DayPeriod.mchana => 'Mchana',
        DayPeriod.jioni => 'Jioni',
        DayPeriod.usiku => 'Usiku',
      };
  String get labelEn => switch (this) {
        DayPeriod.asubuhi => 'Morning',
        DayPeriod.mchana => 'Midday',
        DayPeriod.jioni => 'Evening',
        DayPeriod.usiku => 'Night',
      };
  String get emoji => switch (this) {
        DayPeriod.asubuhi => '🌅',
        DayPeriod.mchana => '☀️',
        DayPeriod.jioni => '🌇',
        DayPeriod.usiku => '🌙',
      };
  String get heroLine => switch (this) {
        DayPeriod.asubuhi =>
          'Jua linachomoza pwani. Harufu ya mandazi na chai inamsha miji.',
        DayPeriod.mchana =>
          'Jua liko juu ya Kariakoo. Harufu ya iliki na karafuu ndiyo kengele ya chakula.',
        DayPeriod.jioni => 'Jua linazama Bahari Hindi. Kaa, meza iko tayari.',
        DayPeriod.usiku => 'Mji umezima taa, lakini jiko bado liko wazi.',
      };
  String get heroLineEn => switch (this) {
        DayPeriod.asubuhi =>
          'The sun rises on the coast. The smell of mandazi and chai wakes the city.',
        DayPeriod.mchana =>
          'The sun is high over Kariakoo. Cardamom and cloves are the lunch bell.',
        DayPeriod.jioni => 'The sun sets into the Indian Ocean. Sit — the table is ready.',
        DayPeriod.usiku => 'The city has dimmed its lights, but the kitchen is still open.',
      };
}

class DarTime {
  final int h, m, day;
  const DarTime({required this.h, required this.m, required this.day});
}

/// Dar es Salaam time = UTC+3 always.
DarTime darTime([DateTime? at]) {
  final t = (at ?? DateTime.now()).toUtc().add(const Duration(hours: 3));
  return DarTime(h: t.hour, m: t.minute, day: t.weekday % 7);
}

/// Period buckets (Dar time): Asubuhi 05–11 · Mchana 11–16 · Jioni 16–19 · Usiku 19–05
/// (web uses 5/11/16/19 — kept identical so web & app agree).
DayPeriod periodOf(DarTime t) {
  if (t.h >= 5 && t.h < 11) return DayPeriod.asubuhi;
  if (t.h >= 11 && t.h < 16) return DayPeriod.mchana;
  if (t.h >= 16 && t.h < 19) return DayPeriod.jioni;
  return DayPeriod.usiku;
}

/// Swahili clock: swahiliHour = (standardHour + 6) % 12, 0 → 12.
/// e.g. 07:00 → "saa 1 asubuhi", 12:22 → "saa 6:22 mchana", 19:00 → "saa 1 usiku".
String swahiliClock(DarTime t, {bool sw = true}) {
  if (!sw) {
    final h12 = t.h % 12 == 0 ? 12 : t.h % 12;
    return '$h12:${t.m.toString().padLeft(2, '0')} ${t.h < 12 ? 'am' : 'pm'}';
  }
  final part = t.h >= 4 && t.h < 6
      ? 'alfajiri'
      : t.h >= 6 && t.h < 12
          ? 'asubuhi'
          : t.h >= 12 && t.h < 16
              ? 'mchana'
              : t.h >= 16 && t.h < 19
                  ? 'jioni'
                  : 'usiku';
  var hour = (t.h + 6) % 12;
  if (hour == 0) hour = 12;
  final mm = t.m.toString().padLeft(2, '0');
  return t.m == 0 ? 'saa $hour $part' : 'saa $hour:$mm $part';
}

String swahiliClockAt(int epochMs, {bool sw = true}) =>
    swahiliClock(darTime(DateTime.fromMillisecondsSinceEpoch(epochMs)), sw: sw);

bool isKitchenOpen(DarTime t, {int openHour = 8, int closeHour = 22}) =>
    t.h >= openHour && t.h < closeHour;

String openStatus(DarTime t, {bool sw = true, int openHour = 8, int closeHour = 22}) {
  final open = isKitchenOpen(t, openHour: openHour, closeHour: closeHour);
  if (sw) return open ? 'Jiko liko wazi' : 'Jiko linafunga hivi karibuni';
  return open ? 'Kitchen is open' : 'Kitchen closing soon';
}

/// Header chip: "saa 12:22 jioni · Jiko liko wazi"
String statusChipLine({bool sw = true, int openHour = 8, int closeHour = 22}) {
  final t = darTime();
  return '${swahiliClock(t, sw: sw)} · ${openStatus(t, sw: sw, openHour: openHour, closeHour: closeHour)}';
}

/// Half-hour delivery slots inside kitchen hours (today + tomorrow), like web slots().
List<int> deliverySlots({int openHour = 8, int closeHour = 22, DateTime? now}) {
  final n = now ?? DateTime.now();
  final dar = n.toUtc().add(const Duration(hours: 3));
  final dayStartUtc = DateTime.utc(dar.year, dar.month, dar.day)
      .subtract(const Duration(hours: 3));
  final out = <int>[];
  for (var d = 0; d < 2; d++) {
    for (var h = openHour + 1.0; h <= closeHour - 0.5; h += 0.5) {
      final at = dayStartUtc.add(Duration(days: d, milliseconds: (h * 3600000).round()));
      if (at.millisecondsSinceEpoch > n.millisecondsSinceEpoch + 3600000) {
        out.add(at.millisecondsSinceEpoch);
      }
    }
  }
  return out;
}

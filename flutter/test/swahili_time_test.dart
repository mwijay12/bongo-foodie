import 'package:bongofoodie/core/utils/swahili_time.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Saa ya Kiswahili', () {
    test('07:00 → saa 1 asubuhi', () {
      expect(swahiliClock(const DarTime(h: 7, m: 0, day: 1)), 'saa 1 asubuhi');
    });
    test('12:22 → saa 6:22 mchana', () {
      expect(swahiliClock(const DarTime(h: 12, m: 22, day: 1)), 'saa 6:22 mchana');
    });
    test('19:00 → saa 1 usiku', () {
      expect(swahiliClock(const DarTime(h: 19, m: 0, day: 1)), 'saa 1 usiku');
    });
    test('period buckets', () {
      expect(periodOf(const DarTime(h: 6, m: 0, day: 1)), DayPeriod.asubuhi);
      expect(periodOf(const DarTime(h: 13, m: 0, day: 1)), DayPeriod.mchana);
      expect(periodOf(const DarTime(h: 17, m: 0, day: 1)), DayPeriod.jioni);
      expect(periodOf(const DarTime(h: 23, m: 0, day: 1)), DayPeriod.usiku);
      expect(periodOf(const DarTime(h: 2, m: 0, day: 1)), DayPeriod.usiku);
    });
    test('kitchen open hours', () {
      expect(isKitchenOpen(const DarTime(h: 10, m: 0, day: 1)), isTrue);
      expect(isKitchenOpen(const DarTime(h: 23, m: 0, day: 1)), isFalse);
    });
  });
}

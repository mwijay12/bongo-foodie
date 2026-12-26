import 'package:intl/intl.dart';

final _tzs = NumberFormat.decimalPattern('en_US');

/// "TSh 10,000" — matches web tsh().
String tsh(num n) => 'TSh ${_tzs.format(n.round())}';

/// Compact: "TSh 10k"
String tshShort(num n) =>
    n >= 1000 ? 'TSh ${(n / 1000).toStringAsFixed(n % 1000 == 0 ? 0 : 1)}k' : tsh(n);

String ratingText(double r, int reviews) => '⭐${r.toStringAsFixed(1)} ($reviews+)';

String prepText(int minutes, {bool sw = true}) =>
    sw ? '⏱ $minutes dak' : '⏱ $minutes min';

/// Tanzania phone → +2557XXXXXXXX (same rule as web normalizePhone).
String? normalizePhone(String input) {
  final d = input.replaceAll(RegExp(r'[\s()-]'), '');
  var n = d;
  if (n.startsWith('0')) n = '+255${n.substring(1)}';
  if (n.startsWith('255')) n = '+$n';
  return RegExp(r'^\+255[67]\d{8}$').hasMatch(n) ? n : null;
}

bool validName(String s) {
  final t = s.trim();
  return t.length >= 2 && t.length <= 100 && RegExp(r'\p{L}', unicode: true).hasMatch(t);
}

bool validLandmark(String s) => s.trim().length >= 6 && s.trim().length <= 300;

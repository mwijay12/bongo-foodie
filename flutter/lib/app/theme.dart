import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Bongo Foodie brand tokens — EXACT palette from the brief.
abstract class AppColors {
  static const navy = Color(0xFF0D1B2A);
  static const orange = Color(0xFFF97316);
  static const orangePressed = Color(0xFFEA580C);
  static const turquoiseTop = Color(0xFF5FC8D8);
  static const turquoiseBottom = Color(0xFFADE3EB);
  static const cream = Color(0xFFFFF6EA);
  static const white = Color(0xFFFFFFFF);
  static const green = Color(0xFF2FA45C);
  static const yellow = Color(0xFFFFB703);
  static const navy40 = Color(0x660D1B2A);
  static const navy08 = Color(0x140D1B2A);

  /// Sky gradients per period.
  static const skyAsubuhi = [Color(0xFFFFD9A8), Color(0xFFFFE9C9)];
  static const skyMchana = [turquoiseTop, turquoiseBottom];
  static const skyJioni = [Color(0xFF2E3A59), Color(0xFFFF7A3D)];
  static const skyUsiku = [Color(0xFF0A1424), Color(0xFF16233C)];

  static List<Color> skyFor(String periodId) => switch (periodId) {
        'asubuhi' => skyAsubuhi,
        'jioni' => skyJioni,
        'usiku' => skyUsiku,
        _ => skyMchana,
      };
}

abstract class AppRadius {
  static const card = 24.0;
  static const hero = 28.0;
  static const chip = 14.0;
  static const input = 16.0;
  static const pill = 100.0;
}

BoxShadow cardShadow({Color? color}) => BoxShadow(
      color: (color ?? AppColors.navy).withValues(alpha: 0.08),
      blurRadius: 24,
      offset: const Offset(0, 8),
    );

BoxShadow orangeGlow() => BoxShadow(
      color: AppColors.orange.withValues(alpha: 0.35),
      blurRadius: 18,
      offset: const Offset(0, 6),
    );

ThemeData buildLightTheme() {
  final base = ThemeData.light(useMaterial3: true);
  final text = GoogleFonts.plusJakartaSansTextTheme(base.textTheme).copyWith(
        bodyMedium: const TextStyle(fontSize: 15, color: AppColors.navy),
        titleLarge: const TextStyle(
            fontSize: 22, fontWeight: FontWeight.w800, color: AppColors.navy),
      );
  return base.copyWith(
    scaffoldBackgroundColor: AppColors.cream,
    colorScheme: base.colorScheme.copyWith(
      primary: AppColors.orange,
      onPrimary: AppColors.white,
      secondary: AppColors.navy,
      surface: AppColors.white,
      onSurface: AppColors.navy,
    ),
    textTheme: text,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: AppColors.navy,
      elevation: 0,
      centerTitle: false,
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.orange,
        foregroundColor: AppColors.white,
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.pill)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.navy,
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.pill)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.input),
        borderSide: BorderSide.none,
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    ),
    chipTheme: ChipThemeData(
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.chip)),
    ),
  );
}

/// Navy-based dark mode (SUSHIMI-style dark elegance, same orange accent).
ThemeData buildDarkTheme() {
  final light = buildLightTheme();
  return light.copyWith(
    brightness: Brightness.dark,
    scaffoldBackgroundColor: AppColors.navy,
    colorScheme: light.colorScheme.copyWith(
      brightness: Brightness.dark,
      surface: const Color(0xFF16233C),
      onSurface: AppColors.white,
      secondary: AppColors.white,
    ),
    textTheme: light.textTheme.apply(bodyColor: AppColors.white, displayColor: AppColors.white),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: AppColors.white,
      elevation: 0,
    ),
  );
}

/// Display font for hero dish names (Fraunces ExtraBold, 52–56px tight).
TextStyle displayStyle({double size = 54, Color color = AppColors.navy}) =>
    GoogleFonts.fraunces(
      fontSize: size,
      fontWeight: FontWeight.w900,
      height: 1.02,
      color: color,
      letterSpacing: -0.5,
    );

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

// ─── Parkit Design Tokens (Light Theme — Parkit_frontend palette) ────────────

class Pk {
  // ── Backgrounds ────────────────────────────────────────────────────────────
  static const bg       = Color(0xFFF5F7F6);   // Mint-tinted off-white
  static const surface  = Colors.white;
  static const surface2 = Color(0xFFF0F4F2);   // Very light tinted grey-green
  static const border   = Color(0xFFE2E9E5);
  static const border2  = Color(0xFFD0DCD8);

  // ── Brand (teal green, matching Parkit_frontend) ────────────────────────────
  static const primary   = Color(0xFF1E7767);
  static const primaryLt = Color(0xFF25A090);
  static const success   = Color(0xFF16A34A);
  static const successLt = Color(0xFF22C55E);
  static const warning   = Color(0xFFD97706);
  static const danger    = Color(0xFFDC2626);
  static const dangerLt  = Color(0xFFE53E3E);

  // ── Text (dark on light background) ────────────────────────────────────────
  static const textPrimary   = Color(0xFF13252C);
  static const textSecondary = Color(0xFF667671);
  static const textMuted     = Color(0xFF94A3A8);

  // ── Special surfaces ────────────────────────────────────────────────────────
  static const cardDark    = Color(0xFF13252C);  // Dark accent card (active session)
  static const accent      = Color(0xFF9DD9C6);  // Mint accent
  static const indicatorBg = Color(0xFFD9F1E7);  // NavigationBar selected indicator

  // ── Radius ─────────────────────────────────────────────────────────────────
  static const r4  = BorderRadius.all(Radius.circular(4));
  static const r6  = BorderRadius.all(Radius.circular(6));
  static const r8  = BorderRadius.all(Radius.circular(8));
  static const r10 = BorderRadius.all(Radius.circular(10));
  static const rClay   = BorderRadius.all(Radius.circular(16));
  static const rClayMd = BorderRadius.all(Radius.circular(12));
  static const rClaySm = BorderRadius.all(Radius.circular(8));

  // ── Shadows (light theme — subtle dark drop shadows) ───────────────────────
  static const clayRaised = [
    BoxShadow(color: Color(0x0F000000), offset: Offset(0, 2), blurRadius: 10),
    BoxShadow(color: Color(0x06000000), offset: Offset(0, 1), blurRadius: 3),
  ];
  static const clayRaisedSm = [
    BoxShadow(color: Color(0x0A000000), offset: Offset(0, 1), blurRadius: 6),
  ];
  static const clayGlow = [
    BoxShadow(color: Color(0x301E7767), offset: Offset(0, 4), blurRadius: 12),
  ];
  static const insetBevel = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0x0A000000), Color(0x00000000)],
  );
  static const scanPanelShadow = [
    BoxShadow(color: Color(0x18000000), offset: Offset(0, -4), blurRadius: 16),
  ];
}

// ─── Typography (Google Fonts Roboto — matches Parkit_frontend) ───────────────

class AppText {
  static TextStyle screenTitle() => GoogleFonts.roboto(
        fontSize: 32, fontWeight: FontWeight.bold, color: Pk.textPrimary);

  static TextStyle welcTitle() => GoogleFonts.roboto(
        fontSize: 28, fontWeight: FontWeight.w800, color: Pk.textPrimary);

  static TextStyle sectionTitle() => GoogleFonts.roboto(
        fontSize: 22, fontWeight: FontWeight.w600, color: Pk.textPrimary);

  static TextStyle cardTitle() => GoogleFonts.roboto(
        fontSize: 19, fontWeight: FontWeight.w800, color: Pk.textPrimary);

  static TextStyle body() => GoogleFonts.roboto(
        fontSize: 16, fontWeight: FontWeight.w500, color: Pk.textPrimary);

  static TextStyle subtitle() => GoogleFonts.roboto(
        fontSize: 15, fontWeight: FontWeight.w400, color: Pk.textSecondary);

  static TextStyle caption() => GoogleFonts.roboto(
        fontSize: 13, fontWeight: FontWeight.w400, color: Pk.textSecondary);

  static TextStyle button() => GoogleFonts.roboto(
        fontSize: 16, fontWeight: FontWeight.w600, color: Colors.white);

  static TextStyle formLabel() => GoogleFonts.roboto(
        fontSize: 14, fontWeight: FontWeight.w700, color: Pk.textPrimary);

  static TextStyle label() => GoogleFonts.roboto(
        fontSize: 14, fontWeight: FontWeight.w500, color: Pk.primary);

  static TextStyle uppercaseLabel() => GoogleFonts.roboto(
        fontSize: 11,
        fontWeight: FontWeight.w700,
        color: Pk.accent,
        letterSpacing: 1.3);

  static TextStyle slotNumber() => GoogleFonts.roboto(
        fontSize: 28, fontWeight: FontWeight.bold, color: Colors.white);

  static TextStyle metricValue() => GoogleFonts.roboto(
        fontSize: 25, fontWeight: FontWeight.w800, color: Colors.white);

  static TextStyle metricLabel() => GoogleFonts.roboto(
        fontSize: 12, fontWeight: FontWeight.w400, color: Colors.white60);
}

// ─── Input decoration (light theme) ──────────────────────────────────────────

InputDecoration pkInputDecoration({
  required String hint,
  required IconData icon,
  Widget? suffix,
}) {
  const r = Pk.rClayMd;
  return InputDecoration(
    hintText: hint,
    hintStyle: const TextStyle(color: Pk.textMuted, fontSize: 14),
    prefixIcon: Icon(icon, color: Pk.primary, size: 20),
    suffixIcon: suffix,
    filled: true,
    fillColor: Pk.surface,
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    border: const OutlineInputBorder(
        borderRadius: r, borderSide: BorderSide(color: Pk.border)),
    enabledBorder: const OutlineInputBorder(
        borderRadius: r, borderSide: BorderSide(color: Pk.border)),
    focusedBorder: const OutlineInputBorder(
        borderRadius: r, borderSide: BorderSide(color: Pk.primary, width: 1.5)),
    errorBorder: const OutlineInputBorder(
        borderRadius: r, borderSide: BorderSide(color: Pk.danger, width: 1.5)),
    focusedErrorBorder: const OutlineInputBorder(
        borderRadius: r, borderSide: BorderSide(color: Pk.danger, width: 1.5)),
    errorStyle: const TextStyle(color: Pk.danger, fontSize: 12),
  );
}

// ─── Theme ────────────────────────────────────────────────────────────────────

ThemeData parkitTheme() {
  return ThemeData(
    brightness: Brightness.light,
    scaffoldBackgroundColor: Pk.bg,
    colorScheme: ColorScheme.fromSeed(
      seedColor: Pk.primary,
      brightness: Brightness.light,
    ).copyWith(
      primary: Pk.primary,
      onPrimary: Colors.white,
      surface: Pk.surface,
      error: Pk.danger,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Pk.bg,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.roboto(
        color: Pk.textPrimary,
        fontSize: 18,
        fontWeight: FontWeight.w700,
      ),
      iconTheme: const IconThemeData(color: Pk.textSecondary),
      systemOverlayStyle: const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.dark,
      ),
    ),
    textTheme: TextTheme(
      displayLarge: GoogleFonts.roboto(color: Pk.textPrimary, fontWeight: FontWeight.w800),
      displayMedium: GoogleFonts.roboto(color: Pk.textPrimary, fontWeight: FontWeight.w700),
      bodyLarge: GoogleFonts.roboto(color: Pk.textPrimary, fontSize: 15),
      bodyMedium: GoogleFonts.roboto(color: Pk.textSecondary, fontSize: 13),
      labelLarge: GoogleFonts.roboto(color: Pk.textPrimary, fontWeight: FontWeight.w600),
    ),
    dividerTheme: const DividerThemeData(color: Pk.border, thickness: 1, space: 1),
    cardTheme: const CardThemeData(
      color: Pk.surface,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: Pk.rClay),
      shadowColor: Colors.transparent,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Pk.surface,
      border: OutlineInputBorder(
        borderRadius: Pk.rClayMd,
        borderSide: BorderSide(color: Pk.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: Pk.rClayMd,
        borderSide: BorderSide(color: Pk.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: Pk.rClayMd,
        borderSide: BorderSide(color: Pk.primary, width: 1.5),
      ),
      labelStyle: TextStyle(color: Pk.textSecondary),
      hintStyle: TextStyle(color: Pk.textMuted),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Pk.primary,
        foregroundColor: Colors.white,
        textStyle:
            GoogleFonts.roboto(fontSize: 15, fontWeight: FontWeight.w600),
        shape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
        minimumSize: const Size(double.infinity, 52),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Pk.primary,
        side: const BorderSide(color: Pk.border),
        shape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: Pk.surface,
      contentTextStyle:
          GoogleFonts.roboto(color: Pk.textPrimary, fontSize: 14),
      behavior: SnackBarBehavior.floating,
      shape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
      elevation: 4,
    ),
    progressIndicatorTheme:
        const ProgressIndicatorThemeData(color: Pk.primary),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Pk.surface,
      indicatorColor: Pk.indicatorBg,
      indicatorShape: const RoundedRectangleBorder(borderRadius: Pk.rClayMd),
      elevation: 0,
      height: 80,
      labelTextStyle: WidgetStatePropertyAll(
        GoogleFonts.roboto(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: Pk.textSecondary),
      ),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return const IconThemeData(color: Pk.primary, size: 26);
        }
        return const IconThemeData(color: Pk.textSecondary, size: 22);
      }),
    ),
    chipTheme: const ChipThemeData(
      backgroundColor: Pk.surface2,
      side: BorderSide(color: Pk.border),
      labelStyle: TextStyle(color: Pk.textSecondary),
      shape: RoundedRectangleBorder(borderRadius: Pk.rClaySm),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Pk.primary : Colors.white),
      trackColor: WidgetStateProperty.resolveWith((s) =>
          s.contains(WidgetState.selected)
              ? Pk.primary.withValues(alpha: 0.4)
              : Pk.border),
    ),
    listTileTheme: const ListTileThemeData(
      iconColor: Pk.primary,
      textColor: Pk.textPrimary,
    ),
    tabBarTheme: TabBarThemeData(
      indicatorColor: Pk.primary,
      labelColor: Pk.primary,
      unselectedLabelColor: Pk.textSecondary,
      labelStyle:
          GoogleFonts.roboto(fontSize: 13, fontWeight: FontWeight.w700),
      unselectedLabelStyle:
          GoogleFonts.roboto(fontSize: 13, fontWeight: FontWeight.w500),
    ),
  );
}

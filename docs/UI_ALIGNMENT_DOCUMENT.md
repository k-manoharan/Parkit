# Parkit — UI Alignment Document
### Current Design System for AdminFrontend & Mobile App

> **Purpose**: This document is a full specification of the current UI for both the Admin Web Console and the Parkit mobile app. It is intended to be fed into a design/AI session to merge the existing system with a Claymorphism aesthetic while preserving functional clarity. Every token, component pattern, spacing rule, and layout structure is catalogued below.

---

## Part 1 — Admin Web Console (React + Tailwind CSS v4)

---

### 1.1 Design Philosophy (Current)

The admin console currently follows a **dark, utilitarian, flat dashboard aesthetic** — inspired by developer tools and monitoring platforms (think Vercel, Linear, Datadog). Key traits:

- Very dark backgrounds with subtle surface elevation
- Hairline borders (1px, low-contrast) for structure
- Monospaced fonts for data/code
- Condensed display font (`Barlow Condensed`) for headers and branding
- Flat, borderless feel — no shadows, no gradients, no depth
- Signal colours (green/red/amber) only for live status — not decorative
- Minimal icon usage (Lucide React, 18px baseline)
- Everything feels dense and functional, not soft or consumer-facing

---

### 1.2 Colour Tokens (Tailwind CSS v4 `@theme`)

Defined in `adminFrontend/src/index.css` using `@theme {}`:

```css
/* Backgrounds — three elevation levels */
--color-bg-base:       #12151a   /* Page background — near black with blue tint */
--color-bg-surface:    #1b1f27   /* Cards, sidebar, header — one step lighter */
--color-bg-elevated:   #232833   /* Inputs, dropdown, hover states — two steps lighter */

/* Borders */
--color-border-hairline: #2a2f3a  /* Single 1px border used everywhere */

/* Text */
--color-text-primary:  #e8eaed   /* Main content — cool off-white */
--color-text-muted:    #8b92a0   /* Labels, placeholders, secondary info */

/* Slot / session status signals */
--color-signal-available: #35c57a  /* Green — slot is free */
--color-signal-occupied:  #e5484d  /* Red — slot has a car */
--color-signal-reserved:  #f2a93b  /* Amber — slot is reserved (car approaching) */
--color-signal-offline:   #5b6472  /* Grey — camera/gate offline */

/* Brand accent */
--color-accent-brand: #3e7bfa     /* Blue — primary action buttons, active nav, links */
```

**Tailwind usage pattern:**
- Backgrounds: `bg-bg-base`, `bg-bg-surface`, `bg-bg-elevated`
- Text: `text-text-primary`, `text-text-muted`
- Borders: `border-border-hairline`
- Status: `text-signal-available`, `bg-signal-occupied/10` (with opacity modifier)
- Brand: `bg-accent-brand`, `text-accent-brand`, `bg-accent-brand/15`

---

### 1.3 Typography

```css
--font-sans:    "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif
--font-display: "Barlow Condensed", ui-sans-serif, sans-serif
--font-mono:    "IBM Plex Mono", ui-monospace, monospace
```

| Usage | Font | Tailwind Class | Size | Weight | Notes |
|---|---|---|---|---|---|
| Page heading | Barlow Condensed | `font-display` | `text-2xl` / `text-3xl` | Default (condensed bold) | Uppercase tracking often added |
| Section label | Barlow Condensed | `font-display text-lg tracking-wide` | 18px | — | Zone names, panel titles |
| Branding | Barlow Condensed | `font-display text-lg` + `tracking-wide` | 18px | — | "SMARTPARK" in sidebar |
| Body / Labels | IBM Plex Sans | `font-sans` (default) | `text-sm` (14px) | `font-medium` | Most UI text |
| Captions / Muted | IBM Plex Sans | `text-xs text-text-muted` | 12px | Normal | Sub-labels, timestamps |
| Data / Codes | IBM Plex Mono | `font-mono` | `text-sm` or `text-[10px]` | `font-semibold` | Slot codes, plate numbers, roles |
| ALL-CAPS labels | IBM Plex Sans | `text-xs uppercase tracking-[0.18em]` | 10px | — | "CONTROL ROOM", "OPERATOR CONSOLE" |

---

### 1.4 Spacing & Layout System

**Page layout:**
```
Screen (100vw × 100vh, flex row, no scroll on outer)
  ├── Sidebar (w-56 = 224px, fixed left, flex-col, border-r)
  └── Main area (flex-1, flex-col)
        ├── Topbar (h-12 = 48px, border-b, bg-bg-surface)
        └── Content area (flex-1, overflow-auto, p-4 = 16px padding)
```

**Sidebar internal layout:**
```
Sidebar (w-56, bg-bg-surface, border-r border-border-hairline)
  ├── Logo block (px-4 py-4, border-b)           ← 16px H pad, 16px V pad
  ├── Nav links (p-2, space-y-0.5)               ← 8px pad, 2px gap between items
  │     Each link: px-3 py-2, rounded-md, flex items-center gap-2.5
  └── User block (p-3, border-t)                 ← 12px pad
        ├── Avatar (h-8 w-8, rounded-full)
        └── Logout button (text-xs, rounded-md, px-3 py-1.5)
```

**Content padding:**
- Page content wrapper: `p-4` (16px all sides)
- Cards / panels: `p-4` to `p-6` (16–24px)
- Within cards, sections separated by `space-y-3` or `space-y-4`

**Grid system (slot grid):**
```
grid grid-cols-2 gap-2
sm: grid-cols-4
md: grid-cols-6
lg: grid-cols-8
```
Each slot cell: `px-2 py-3`, `rounded-md`, `flex flex-col items-center justify-center`

---

### 1.5 Component Catalogue

#### Sidebar Navigation Link
```
Base:    flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-text-muted
         hover: bg-bg-elevated text-text-primary (transition-colors)
Active:  bg-accent-brand/15 font-medium text-accent-brand
```
Icon size: `18px` (Lucide React)

#### Topbar
```
h-12 bg-bg-surface border-b border-border-hairline px-4
  Left: "OPERATOR CONSOLE" — font-display text-sm tracking-widest text-text-muted
  Right: Live indicator pill + Facility selector
```
Live indicator pill:
```
rounded-full border border-border-hairline px-2.5 py-0.5 text-[11px]
  Online:  text-accent-brand + live-pulse dot animation (1.6s ease-in-out)
  Offline: text-text-muted
  Dot: h-1.5 w-1.5 rounded-full bg-current
```

#### Card / Panel
```
rounded-lg border border-border-hairline bg-bg-surface p-4
```
No shadows, no gradients. Structure purely from border + background colour.

#### Primary Button
```
rounded-md bg-accent-brand py-2.5 font-medium text-white
  disabled: opacity-50
  icon+text: flex items-center gap-2
```

#### Secondary / Ghost Button
```
rounded-md border border-border-hairline px-3 py-1.5 text-sm text-text-muted
  hover: bg-bg-surface
```

#### Destructive Button
```
rounded-md bg-signal-occupied px-3 py-1.5 text-sm font-medium text-white
```

#### Text Input
```
w-full rounded-md border border-border-hairline bg-bg-elevated
py-2.5 pl-9 pr-3 text-text-primary
  focus-visible: outline 2px solid var(--color-accent-brand)
```
Icon prefix: absolute-positioned `left-3 top-1/2 -translate-y-1/2 text-text-muted`, size 16px

#### Status Badge (inline label)
```
rounded px-2 py-0.5 font-mono text-[11px] tracking-wide
  AVAILABLE: text-signal-available bg-signal-available/10
  OCCUPIED:  text-signal-occupied  bg-signal-occupied/10
  RESERVED:  text-signal-reserved  bg-signal-reserved/10
  ONLINE:    text-signal-available bg-signal-available/10
  OFFLINE:   text-signal-offline   bg-signal-offline/15
  CRITICAL:  text-signal-occupied  bg-signal-occupied/10
  WARNING:   text-signal-reserved  bg-signal-reserved/10
  INFO:      text-accent-brand     bg-accent-brand/10
```

#### Slot Cell (Live Monitoring grid)
```
rounded-md border px-2 py-3 transition-colors
flex flex-col items-center justify-center
  AVAILABLE: bg-signal-available/10 border-signal-available/40 text-signal-available
  OCCUPIED:  bg-signal-occupied/10  border-signal-occupied/40  text-signal-occupied
  RESERVED:  bg-signal-reserved/10  border-signal-reserved/40  text-signal-reserved
  UNKNOWN:   bg-bg-elevated         border-border-hairline      text-text-muted
```
Content: `font-mono text-sm font-semibold` (code) + `text-[10px] uppercase tracking-wide opacity-80` (status)

Pulse animation on status change: `slot-pulse` → `@keyframes slot-glow` (box-shadow ripple, 200ms ease-out)

#### Confirm Dialog (Modal)
```
Overlay: fixed inset-0 z-50 flex items-center justify-center bg-black/60
Box:     w-full max-w-md rounded-lg border border-border-hairline bg-bg-elevated p-5 shadow-2xl
Title:   font-display text-xl tracking-wide text-text-primary
Body:    mt-2 text-sm text-text-muted
Buttons: flex justify-end gap-2 mt-5
```

#### Empty State
```
rounded-lg border border-dashed border-border-hairline bg-bg-surface px-4 py-10 text-center
Title: text-sm font-medium text-text-primary
Hint:  text-xs text-text-muted mt-1
```

#### Login Page Card
```
Outer: min-h-screen bg-bg-base flex items-center justify-center p-4
Card:  w-full max-w-md rounded-xl border border-border-hairline bg-bg-surface p-8
Logo:  h-12 w-12 rounded-lg bg-accent-brand flex items-center justify-center
       font-display text-2xl text-white ("P")
Title: font-display text-3xl tracking-wide ("CONTROL ROOM")
```

#### Section Heading pattern (inside pages)
```
<h1 className="text-2xl font-bold text-gray-100">Page Title</h1>
<p  className="text-gray-400 text-sm mt-1">Subtitle / description</p>
```

---

### 1.6 Animations

```css
/* 1. Live pulse — for socket connection dot */
@keyframes live-pulse {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.45; }
}
.live-pulse { animation: live-pulse 1.6s ease-in-out infinite; }

/* 2. Slot glow — fired on slot status change */
@keyframes slot-glow {
  0%   { box-shadow: 0 0 0 0 currentColor; }
  100% { box-shadow: 0 0 18px 2px currentColor; }
}
.slot-pulse { animation: slot-glow 200ms ease-out; }
```

No other animations or transitions beyond `transition-colors` (150ms default Tailwind).

---

### 1.7 QR Code Cards (Gates page)

```
Card:        bg-[#11131a] border border-{color}/30 rounded-xl overflow-hidden
Accent bar:  h-1 bg-gradient-to-r from-{color} to-{lighter} (top edge only)
Icon block:  flex flex-col items-center gap-4 p-5
QR wrapper:  bg-white p-3 rounded-lg shadow-sm (white bg for QR readability)
QR size:     140px × 140px (QRCodeSVG)
Payload text: text-xs text-gray-600 font-mono
Print button: w-full text-xs font-semibold border border-gray-700 rounded-lg py-2
```

Entry gates: green accent (`border-green-500/30`, `from-green-500 to-emerald-400`)
Exit gates:  orange accent (`border-orange-500/30`, `from-orange-500 to-amber-400`)

---

### 1.8 Summary — What the Admin UI IS and ISN'T

| IS | ISN'T |
|---|---|
| Flat, zero-depth surface hierarchy | Skeuomorphic or material-style |
| Cold dark colour palette (blue-grey tones) | Warm or colourful |
| Dense, data-rich layout | Spacious / consumer-app |
| Monospaced fonts for data | Expressive or decorative type |
| Hairline 1px borders for structure | Heavy shadow-based depth |
| Status signals only for live data | Decorative colour use |
| Condensed display font for headings | Serif or rounded heading fonts |

---

---

## Part 2 — Parkit Mobile App (Flutter)

---

### 2.1 Design Philosophy (Current)

The mobile app follows a **flat, professional, sharp-cornered dark UI** — intentionally restrained. Design decisions:

- Near-black background (`#0D0D0D`), very subtle surface elevation
- **No gradients anywhere** (explicitly removed in the redesign)
- **Small border radii** — 4–10px maximum, never pill or fully rounded cards
- **Solid blue** (`#2563EB`) as the single brand accent — no secondary colours decoratively
- All buttons are flat filled rectangles (no shadows, no glows)
- Borders are always 1px, `#2C2C2C`
- Status colours (green/red/amber) only for live data indicators
- Typography is clean sans-serif (system default) — no display fonts
- App bar: always flat, no elevation, bottom-bordered with `Pk.border`

---

### 2.2 Design Tokens (`lib/theme.dart` — `Pk` class)

```dart
class Pk {
  // ── Backgrounds ───────────────────────────────────────────────────
  static const bg       = Color(0xFF0D0D0D);  // Page scaffold background
  static const surface  = Color(0xFF181818);  // Cards, panels
  static const surface2 = Color(0xFF222222);  // Input fill, nested surfaces

  // ── Borders ───────────────────────────────────────────────────────
  static const border   = Color(0xFF2C2C2C);  // Primary 1px border
  static const border2  = Color(0xFF383838);  // Secondary / info banners

  // ── Brand ─────────────────────────────────────────────────────────
  static const primary   = Color(0xFF2563EB);  // Solid blue — buttons, icons
  static const primaryLt = Color(0xFF3B82F6);  // Light blue — reserved status
  static const success   = Color(0xFF16A34A);  // Dark green — success fill
  static const successLt = Color(0xFF22C55E);  // Light green — active status text
  static const warning   = Color(0xFFD97706);  // Amber
  static const danger    = Color(0xFFDC2626);  // Dark red
  static const dangerLt  = Color(0xFFF87171);  // Light red — error text

  // ── Text ──────────────────────────────────────────────────────────
  static const textPrimary   = Color(0xFFF1F5F9);  // Main text
  static const textSecondary = Color(0xFF94A3B8);  // Sub-labels
  static const textMuted     = Color(0xFF475569);  // Placeholders, captions

  // ── Border Radii (intentionally small) ───────────────────────────
  static const r4  = BorderRadius.all(Radius.circular(4));
  static const r6  = BorderRadius.all(Radius.circular(6));
  static const r8  = BorderRadius.all(Radius.circular(8));
  static const r10 = BorderRadius.all(Radius.circular(10));
}
```

---

### 2.3 Typography

Flutter uses system fonts (no custom fonts loaded). Text styles defined in `parkitTheme()`:

| Role | fontSize | fontWeight | Color | Notes |
|---|---|---|---|---|
| App bar title | 17 | w700 | `textPrimary` | letterSpacing 0.1 |
| Screen heading | 22–26 | w800 | `textPrimary` | letterSpacing -0.2 to -0.3 |
| Section label (ALL-CAPS) | 11 | w700 | `textMuted` | letterSpacing 1.0, uppercase |
| Body | 14–15 | w500–w600 | `textPrimary` | |
| Sub-label | 12–13 | Normal | `textSecondary` | |
| Caption / muted | 11–12 | Normal | `textMuted` | |
| Monospace data (timer, plate) | 28–46 | w800–w900 | `textPrimary` | `fontFamily: 'monospace'` |
| Status labels | 11–12 | w700 | Status colour | letterSpacing 0.4 |
| Button label | 14 | w600 | white | letterSpacing 0.2 |

Key rule: **No ShaderMask gradient text anywhere** (was present before redesign, now explicitly removed).

---

### 2.4 Spacing & Layout System

**Screen padding:** `EdgeInsets.all(20)` or `EdgeInsets.symmetric(horizontal: 24–28)` for most screens.

**AppBar pattern (all screens):**
```dart
AppBar(
  backgroundColor: Pk.bg,       // transparent / same as page
  title: Text('Title'),
  leading: back arrow (size 18),
  elevation: 0,
  bottom: PreferredSize(
    preferredSize: Size.fromHeight(1),
    child: Divider(color: Pk.border, height: 1),  // hairline separator
  ),
)
```

**Card / Section Container:**
```dart
Container(
  decoration: BoxDecoration(
    color: Pk.surface,
    borderRadius: Pk.r8,
    border: Border.all(color: Pk.border),
  ),
  // Internal padding: EdgeInsets.all(16–20)
)
```
**No elevation, no shadow, no gradient.**

**Info/warning banner:**
```dart
Container(
  padding: EdgeInsets.all(14),
  decoration: BoxDecoration(
    color: Pk.surface2,
    borderRadius: Pk.r6,
    border: Border.all(color: Pk.border2),
  ),
  child: Row(children: [
    Icon(Icons.info_outline_rounded, color: Pk.textMuted, size: 16),
    SizedBox(width: 10),
    Text(body, style: TextStyle(color: Pk.textSecondary, fontSize: 13, height: 1.5)),
  ]),
)
```

**Section header pattern:**
```dart
Row(children: [
  Container(width: 7, height: 7, decoration: BoxDecoration(color: accent, shape: BoxShape.circle)),
  SizedBox(width: 8),
  Text('SECTION NAME', style: TextStyle(
    color: accent, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.0,
  )),
])
```
Small dot + ALL-CAPS label — same as admin console's visual language.

**Table row pattern (detail screens):**
```dart
Padding(
  padding: EdgeInsets.symmetric(horizontal: 16, vertical: 12),
  child: Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Text(label, style: TextStyle(color: Pk.textSecondary, fontSize: 13)),
      Text(value, style: TextStyle(color: Pk.textPrimary, fontSize: 14, fontWeight: w500)),
    ],
  ),
)
// Separated by: Divider(color: Pk.border, height: 1, thickness: 1)
```

**List row pattern (history, vehicles):**
```dart
Container(
  decoration: BoxDecoration(border: Border(bottom: BorderSide(color: Pk.border))),
  child: ListTile(
    leading: Container(   // 40×40, Pk.r6, Pk.primary.withOpacity(0.1) bg
      child: Icon(icon, color: Pk.primary, size: 20),
    ),
    title: Text(primary, style: w600 14px textPrimary),
    subtitle: Text(secondary, style: 12px textSecondary),
    trailing: badge or icon,
  ),
)
```

---

### 2.5 Component Catalogue

#### Primary Action Button (`GradientButton` — now flat, name preserved for compat)
```dart
Container(
  width: double.infinity,   // full width by default
  height: 50,
  decoration: BoxDecoration(
    color: Pk.primary,      // solid blue — NO gradient
    borderRadius: Pk.r6,    // 6px radius — deliberately sharp
  ),
  child: Row(children: [
    Icon(icon, color: Colors.white, size: 18),
    SizedBox(width: 8),
    Text(label, style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: w600, letterSpacing: 0.2)),
  ]),
)
// Disabled state: color = Pk.surface2, border = Pk.border, text = Pk.textMuted
// Press animation: ScaleTransition 1.0 → 0.97 (80ms ease-out)
```

#### Input Field (`pkInputDecoration`)
```dart
fillColor: Pk.surface2
border: OutlineInputBorder(borderRadius: Pk.r6, borderSide: Pk.border)
focused: borderSide color Pk.primary, width 1.5
error: borderSide color Pk.danger, width 1.5
prefixIcon: color Pk.primary, size 18
hintStyle: color Pk.textMuted, fontSize 14
contentPadding: horizontal 14, vertical 14
```

#### Status Dot Indicator
```dart
Container(
  width: 7–8, height: 7–8,
  decoration: BoxDecoration(color: statusColor, shape: BoxShape.circle),
)
```
Used in: active session card header, section headers.

#### Session Status Badge (inline)
```dart
Container(
  padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
  decoration: BoxDecoration(
    color: statusColor.withOpacity(0.12),
    borderRadius: Pk.r4,
    border: Border.all(color: statusColor.withOpacity(0.3)),
  ),
  child: Text(label, style: TextStyle(color: statusColor, fontSize: 12, fontWeight: w600)),
)
```

Status → Color mapping:
```
active    → Pk.successLt (#22C55E)
reserved  → Pk.primaryLt (#3B82F6)
detecting → Pk.warning   (#D97706)
completed → Pk.textSecondary
cancelled → Pk.dangerLt
```

#### SlotBadge
```dart
Container(
  width: large ? 110 : 80,
  height: large ? 110 : 80,
  decoration: BoxDecoration(
    color: Pk.primary,      // solid blue square
    borderRadius: Pk.r8,    // NOT a circle
  ),
  child: Text(label, style: TextStyle(
    color: Colors.white,
    fontSize: size * 0.28,
    fontWeight: w800,
    fontFamily: 'monospace',
    letterSpacing: 1.5,
  )),
)
```

#### Quick Action Tile (Home screen)
```dart
Container(
  padding: EdgeInsets.symmetric(vertical: 16),
  decoration: BoxDecoration(
    color: Pk.surface,
    borderRadius: Pk.r8,
    border: Border.all(color: Pk.border),
  ),
  child: Column(children: [
    Icon(icon, color: tileColor, size: 24),
    SizedBox(height: 8),
    Text(label, style: TextStyle(color: Pk.textSecondary, fontSize: 11, fontWeight: w600, letterSpacing: 0.2)),
  ]),
)
```
Tile colours: Scan=`Pk.primary`, Vehicles=`#7C3AED` (purple), History=`#0891B2` (teal)

#### Active Session Card (Home screen)
```dart
Container(
  padding: EdgeInsets.all(18),
  decoration: BoxDecoration(
    color: Pk.surface,
    borderRadius: Pk.r8,
    border: Border.all(color: accentColor.withOpacity(0.35)),
    // accentColor = Pk.successLt (active) or Pk.primaryLt (reserved)
  ),
  // Header: status dot + "Active Session" text + chevron right
  // Body: SessionCard widget
  // Footer: full-width View Session button
)
```

#### Timer Display (Active Session screen)
```dart
Container(
  padding: EdgeInsets.symmetric(vertical: 28),
  decoration: BoxDecoration(
    color: Pk.surface,
    borderRadius: Pk.r8,
    border: Border.all(color: Pk.successLt.withOpacity(0.25)),
  ),
  child: Column(children: [
    Row(children: [dot, Text('TIME PARKED')]),   // small green dot + 11px ALL-CAPS
    Text(_fmt(_elapsed), style: TextStyle(
      color: Pk.textPrimary, fontSize: 46, fontWeight: w800,
      fontFamily: 'monospace', letterSpacing: 4,
    )),
  ]),
)
```

#### Scan Screen (QR Scanner)
```dart
// Camera fills top portion of screen, black background
// Viewfinder overlay:
Container(
  width: 210, height: 210,
  decoration: BoxDecoration(
    border: Border.all(color: Pk.primaryLt, width: 2),  // entry gate
    // or Pk.warning for exit gate
    borderRadius: Pk.r8,
  ),
)
// Bottom panel:
Container(
  decoration: BoxDecoration(
    color: Pk.surface,
    border: Border(top: BorderSide(color: Pk.border)),
    // NO rounded top corners — flat cut
  ),
  padding: EdgeInsets.fromLTRB(20, 20, 20, 32),
)
```

#### Confirmed Check (Slot Allocated / Amount Due screens)
```dart
Container(
  width: 80, height: 80,
  decoration: BoxDecoration(
    color: Pk.success,      // dark green fill
    borderRadius: Pk.r8,    // NOT a circle
  ),
  child: Icon(Icons.check_rounded, color: Colors.white, size: 44),
)
```

---

### 2.6 Screen-by-Screen Layout Summary

#### Login Screen
```
Scaffold(bg: Pk.bg)
  Center → SingleChildScrollView → Column
    ├── [Logo block]
    │     Container(64×64, Pk.primary, Pk.r8, Icon parking_rounded 34px)
    │     SizedBox(18)
    │     Text("Parkit", 32px, w800, textPrimary)
    │     Text("Smart parking at your fingertips", 13px, textSecondary)
    ├── SizedBox(40)
    ├── [Email label + TextFormField]
    ├── SizedBox(16)
    ├── [Password label + TextFormField]
    ├── SizedBox(28)
    ├── GradientButton("Sign In") — full width
    └── Text.rich("Don't have an account? Register")
```

#### Home Screen
```
Scaffold(bg: Pk.bg)
  SafeArea → CustomScrollView (slivers)
    ├── SliverToBoxAdapter — Header row
    │     Column: "Hello, {name}" (13px, textSecondary)
    │              "Parkit" (24px, w800, textPrimary)
    │     Right: profile icon + logout icon
    ├── SliverToBoxAdapter — Divider (Pk.border, 1px)
    ├── SliverToBoxAdapter — Session card (active or empty state)
    ├── SliverToBoxAdapter — "QUICK ACTIONS" section
    │     Row of 3 equal-width _ActionTile widgets
    └── SliverToBoxAdapter — SizedBox(32)
```

#### Active Session Screen
```
Scaffold(bg: Pk.bg) → AppBar → body SingleChildScrollView(p:20)
  ├── Timer card (with green border)
  ├── SizedBox(16)
  ├── _Section (facility, slot, zone, floor — table rows)
  ├── SizedBox(12)
  ├── _Section (vehicle info — table rows)  [conditional]
  ├── SizedBox(16)
  ├── Info banner (Pk.surface2, border2)
  ├── SizedBox(20)
  └── GradientButton("Scan Exit Gate")
```

#### Slot Allocated Screen
```
Scaffold(bg: Pk.bg) → SafeArea → FadeTransition → Column(center)
  ├── ScaleTransition → Container(80×80, Pk.success, Pk.r8, check icon)
  ├── SizedBox(20)
  ├── Text("Slot Assigned", 22px, w800)
  ├── Text(facilityName, 13px, textSecondary)
  ├── SizedBox(28)
  ├── SlotBadge(label, large: true)
  ├── SizedBox(24)
  ├── Info table (_Section with 2–3 rows)
  ├── SizedBox(24)
  ├── Info banner
  ├── SizedBox(24)
  ├── GradientButton("Confirm Parked")
  └── Text("Auto-navigating in 8 seconds…", 11px, white 20% opacity)
```

#### Amount Due Screen
```
Scaffold(bg: Pk.bg) → AppBar("Session Complete") → Padding(24)
  ├── SizedBox(32)
  ├── Container(64×64, Pk.success, Pk.r8, check icon)
  ├── SizedBox(20)
  ├── Text("AMOUNT DUE", 11px, w700, textMuted, letterSpacing 1.2)
  ├── SizedBox(8)
  ├── Text("{currency} {fee}", 48px, w900, monospace, letterSpacing 2)
  ├── Text("Duration: ...", 14px, textSecondary)
  ├── SizedBox(12)
  ├── [Payment status badge — amber border/bg]
  ├── Spacer()
  └── GradientButton("Pay at Counter — Done")
```

---

### 2.7 Summary — What the Mobile UI IS and ISN'T

| IS | ISN'T |
|---|---|
| Flat dark (#0D0D0D) base | Light mode |
| Sharp 6–8px corners | Pill-shaped or circular cards |
| Solid blue buttons (no gradient) | Gradient fills |
| 1px border structure | Shadow-based depth |
| Monospace for data, sans for UI | Decorative or rounded fonts |
| ALL-CAPS 11px section labels | Sentence-case section labels |
| Table-row detail layout | Grid-based detail cards |
| Status dots (7px circles) | Status bars or badges on headers |
| Hairline dividers between rows | Card-per-row approach |
| System default dark font | Custom loaded font |

---

---

## Part 3 — Cross-Platform Alignment

The following principles are **shared** between admin and mobile — ensure the Claymorphism redesign preserves this:

### Shared Design Language

| Principle | Admin (Web) | App (Flutter) | Rule for redesign |
|---|---|---|---|
| Background palette | `#12151a` (blue-grey dark) | `#0D0D0D` (pure dark) | Both are dark; clay should be darker clay, not light clay |
| Border | 1px hairline `#2a2f3a` / `#2C2C2C` | Same pattern | Keep as structural element — clay can add glow/tint |
| Brand accent | `#3e7bfa` | `#2563EB` | Harmonise to one blue or treat as sibling blues |
| Status signals | green/red/amber (same semantics) | Same | Do not change status colour semantics |
| Typography role | Display (condensed) / Mono / Sans | Sans / Mono | Mobile gets a display font in redesign |
| Button shape | `rounded-md` (~6px) | `Pk.r6` (6px) | Both use minimal radius — clay will increase |
| Card pattern | surface bg + 1px border | surface bg + 1px border | Clay will add depth/softness |
| Icon library | Lucide React (18px) | Material Icons (18–24px) | Different libraries — align conceptually |
| Spacing rhythm | 4/8/12/16/24px grid | 8/12/16/20/24px grid | Both use 8px base grid |
| Status dot | 6px circle (live indicator) | 7px circle (status) | Clay can glow/pulse |

### Signal Colour Semantics (MUST NOT CHANGE)

```
Green  (#35c57a / #22C55E) = AVAILABLE / ACTIVE — safe, free, working
Red    (#e5484d / #F87171) = OCCUPIED / ERROR — full, blocked, danger
Amber  (#f2a93b / #D97706) = RESERVED / WARNING — transitional, caution
Grey   (#5b6472)            = OFFLINE / UNKNOWN — inactive, no data
Blue   (#3e7bfa / #2563EB) = BRAND — primary action, links, focus
```

These are functional signals, not decorative. The Claymorphism redesign must preserve these exact colour roles.

---

## Part 4 — Prompting Notes for the Redesign

When merging Claymorphism into this system, the return prompt should address:

1. **Specific token changes** — which hex values change, not just "make it softer"
2. **Shadow/depth values** — exact `box-shadow` / Flutter `BoxShadow` parameters
3. **Blur/glass effect** — if frosted glass is used, exact `backdrop-filter: blur(Npx)` and background opacity
4. **Border treatment** — does the 1px hairline stay, become a soft glow, or disappear?
5. **Corner radius changes** — from 6–8px to what? (typical clay: 16–24px for cards, 12px for buttons)
6. **Colour palette shifts** — does the base dark change, or do clay colours sit on top?
7. **Gradient introduction** — are gradients only on surfaces, only on buttons, or both?
8. **Component-level specifics** — the slot grid cells, the timer display, the QR card — each needs individual treatment
9. **Font changes** — does Barlow Condensed stay for admin? Does mobile get a softer display font?
10. **Animation additions** — clay hover states, button press depressions, card lift effects

The return prompt should be **implementation-ready**: specific CSS/Tailwind classes for admin, specific Flutter `BoxDecoration` and `TextStyle` code for mobile.

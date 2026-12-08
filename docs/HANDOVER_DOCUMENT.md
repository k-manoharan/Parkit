# Smart Parking System — Comprehensive Project Handover Document

> **System Overview**: An end-to-end Smart Parking Solution featuring a one-time facility onboarding wizard (AI-assisted slot extraction, duplicate review, gate configuration, pricing), automated slot allocation, ANPR gate scanning, real-time WebSocket monitoring, an Admin Web Console (React), and a User Mobile App (Flutter/Dart — "ParkIt").

> **Last Updated**: September 2026

---

## 1. Project Architecture & Stack Overview

```
v01/
├── docs/                      # All project documentation
│   ├── HANDOVER_DOCUMENT.md   # ← This file
│   ├── FULL_TECHNICAL_DOCUMENT.md
│   ├── FAQ.md
│   └── UI_ALIGNMENT_DOCUMENT.md
├── openapi.yaml               # OpenAPI 3.0 API specification
├── docker-compose.yml         # PostgreSQL local environment
├── backend/                   # Node.js + TypeScript + Express + Prisma
├── adminFrontend/             # React 19 + Vite + Tailwind CSS v4
├── App/                       # Flutter 3.x + Riverpod ("ParkIt" mobile app)
└── Parkit_frontend/           # Flutter UI reference/prototype (offline, no backend)
```

### Technology Matrix

| Layer | Core Technologies | Key Packages |
|:---|:---|:---|
| **Backend API** | Node.js 20+, Express, TypeScript | Prisma ORM, Socket.IO, Zod, JsonWebToken, Bcrypt, Pino |
| **Database** | PostgreSQL | Prisma Migrate, split seed scripts |
| **Admin Console** | React 19, Vite, TypeScript | Zustand, TanStack Query v5, Socket.IO Client, Tailwind CSS v4, Lucide Icons, `react-qr-code` |
| **Parker App** | Flutter 3.x, Dart | Riverpod 2.x, Dio 5.x, GoRouter 14.x, `mobile_scanner` 6.x, `google_fonts`, `shared_preferences` |
| **AI Layer** | Mock adapter (real model integration pending) | `AiAdapter` interface, `MockAiAdapter` |
| **Testing** | Jest + Supertest (backend), Vitest + MSW (admin), `mocktail` (Flutter) | |

---

## 2. Directory Structure & Key Files

### 2.1 Backend (`/backend`)

```
backend/
├── prisma/
│   ├── schema.prisma          # Complete database schema
│   ├── seed.ts                # Master seed runner (calls both sub-seeds)
│   └── seeds/
│       ├── facilitySetup.ts   # Facility, zones, slots, cameras, gates, admins, alerts
│       └── mobileUsers.ts     # Parker users, vehicles, historical + live sessions
├── src/
│   ├── server.ts              # HTTP + Socket.IO bootstrap
│   ├── app.ts                 # Express app: CORS, routes, global error handler
│   ├── ai-mock/               # AI adapter interface + mock implementation
│   │   ├── aiAdapter.interface.ts
│   │   ├── mockAiAdapter.ts
│   │   └── registry.ts
│   ├── controllers/           # Route handlers
│   ├── services/              # Business logic (see §4)
│   ├── routes/                # Express routers
│   ├── middlewares/           # auth (JWT + RBAC), errorHandler
│   ├── sockets/               # Socket.IO namespace managers (/dashboard, /alerts)
│   └── validations/           # Zod schemas
└── tests/                     # Jest + Supertest integration tests
```

### 2.2 Admin Console (`/adminFrontend`)

```
adminFrontend/src/
├── pages/
│   ├── Landing.tsx            # Entry point: routes to /onboarding or /login
│   ├── Login.tsx              # Admin login
│   ├── OnboardingWizard.tsx   # 8-step facility setup wizard
│   ├── LiveMonitoring.tsx     # Real-time slot grid per zone
│   ├── Configuration.tsx      # Slots, cameras, zones management + "Fix slot zones"
│   ├── Gates.tsx              # QR code display (Entry / Exit separated)
│   ├── Alerts.tsx             # Alert feed with resolve
│   ├── EntryExit.tsx          # Manual session overrides
│   ├── Vehicles.tsx           # Plate/vehicle search
│   ├── Reports.tsx            # Session reports
│   ├── Facilities.tsx         # Facility overview
│   └── Cameras.tsx            # Camera management
├── api/                       # Axios instance + per-resource endpoint functions
│   └── onboarding.ts          # Onboarding + realignSlotZones API client
├── store/authStore.ts         # Zustand: JWT token, admin user, activeFacilityId
├── components/
│   ├── Layout.tsx             # Sidebar + Topbar (light claymorphism)
│   └── ProtectedRoute.tsx
└── index.css                  # Tailwind v4 + custom clay-shadow design tokens
```

### 2.3 Parker App (`/App`)

```
App/lib/
├── main.dart                  # ProviderScope entry point
├── router.dart                # GoRouter + _AuthListenable (uses valueOrNull — safe)
├── theme.dart                 # Pk design tokens (light palette) + AppText (Roboto)
├── models/                    # user, vehicle, parking_session, slot, facility
├── services/
│   ├── api_client.dart        # Dio client, JWT refresh, friendly error wrapping
│   └── socket_service.dart    # Socket.IO /dashboard listener
├── providers/
│   ├── auth_provider.dart     # AuthNotifier (StateNotifier<AsyncValue<User?>>)
│   ├── session_provider.dart  # SessionNotifier + sessionHistoryProvider
│   ├── vehicle_provider.dart  # VehicleNotifier
│   └── socket_provider.dart   # Socket singleton
├── screens/
│   ├── login_screen.dart      # ParkIt branding + light theme login
│   ├── register_screen.dart   # New user registration
│   ├── home_screen.dart       # BrandMark, date, dark active card, quick actions
│   ├── history_screen.dart    # TabController: Active / Upcoming / History + search
│   ├── profile_screen.dart    # Avatar header, stats, achievements, account options
│   ├── scan_gate_screen.dart  # QR scanner (entry) — validates ENTRY type
│   ├── scan_exit_screen.dart  # QR scanner (exit) — validates EXIT type
│   ├── confirm_vehicle_screen.dart  # Plate confirmation after entry scan
│   ├── slot_allocated_screen.dart   # Slot assigned animation + Confirm Parked
│   ├── active_session_screen.dart   # Elapsed timer + manual exit
│   ├── amount_due_screen.dart       # Fee display after exit
│   └── vehicles_screen.dart         # Manage registered vehicles
├── widgets/
│   ├── bottom_nav.dart        # Shared NavigationBar (Home/Bookings/Profile)
│   ├── gradient_button.dart   # PkButton (press animation, clay shadow)
│   ├── session_card.dart      # Session summary card
│   ├── slot_badge.dart        # Slot label badge
│   └── vehicle_tile.dart      # Vehicle list item
└── assets/images/
    └── parkit_logo.png        # App logo (shared from Parkit_frontend)
```

---

## 3. Database Schema

Managed via Prisma (`backend/prisma/schema.prisma`). All migrations are in `backend/prisma/migrations/`.

### Entity Relationship (simplified)

```
Facility  ──< Zone  ──< ParkingSlot ──< ParkingSession
Facility  ──< Gate  ──< ParkingSession (entry/exit)
Facility  ──< Camera ──> ParkingSlot (primary_camera)
Facility  ──< RawSlotDetection  (onboarding AI output)
Facility  ──< AdminUser
User      ──< Vehicle ──< ParkingSession
```

### Core Models

| Model | Key Fields | Notes |
|:---|:---|:---|
| **Facility** | `facility_id`, `name`, `onboarding_status` (`NOT_STARTED`/`IN_PROGRESS`/`COMPLETED`), `onboarding_step` (0-8), `hourly_rate`, `currency`, `grace_period_minutes`, `minimum_fee` | Onboarding must be COMPLETED before live use |
| **Zone** | `zone_id`, `facility_id`, `name`, `floor_level` | Groups slots by area/floor |
| **ParkingSlot** | `slot_id`, `zone_id`, `slot_code`, `slot_type`, `status`, `primary_camera_id`, `source_detection_id` | `status`: `AVAILABLE`, `RESERVED`, `OCCUPIED`, `MAINTENANCE`, `BLOCKED`, `UNKNOWN` |
| **Camera** | `camera_id`, `zone_id`, `camera_type` (`PARKING_SLOT_CAM`, `ANPR`, `GATE_ENTRY_CAM`, `GATE_EXIT_CAM`), `empty_lot_image_url` | Each gate must have exactly one ANPR camera |
| **RawSlotDetection** | `detection_id`, `camera_id`, `suggested_code`, `bounding_box`, `confidence`, `status` (`PENDING_REVIEW`/`CONFIRMED`/`REJECTED`/`DUPLICATE_REMOVED`) | Created during onboarding AI extraction |
| **Gate** | `gate_id`, `facility_id`, `camera_id` (ANPR), `name`, `gate_type` (`ENTRY`/`EXIT`/`BOTH`), `qr_code` | QR payload: `{"gateId": N, "type": "ENTRY"\|"EXIT"}` |
| **AdminUser** | `admin_id`, `facility_id`, `email`, `password_hash`, `role` (`SUPER_ADMIN`/`FACILITY_ADMIN`/`SECURITY_STAFF`) | Separate from `User` (parker) |
| **User** | `user_id`, `email`, `password_hash`, `name`, `phone_number` | Mobile app parker accounts |
| **Vehicle** | `vehicle_id`, `user_id`, `license_plate`, `vehicle_type` (`CAR`/`BIKE`/`EV_CAR`/`EV_BIKE`/`TRUCK`/`OTHER`), `make`, `model`, `color` | |
| **ParkingSession** | `session_id`, `user_id`, `vehicle_id`, `slot_id`, `entry_gate_id`, `exit_gate_id`, `entry_time`, `exit_time`, `status`, `duration_minutes`, `parking_fee`, `payment_status` | `status`: `RESERVED`→`ACTIVE`→`COMPLETED` |
| **Detection** | `detection_id`, `camera_id`, `detection_type` (`SLOT_OCCUPANCY`/`VEHICLE_PLATE`), `detected_status`, `license_plate_detected` | Runtime camera events |
| **Alert** | `alert_id`, `alert_type`, `severity` (`INFO`/`WARNING`/`CRITICAL`), `is_resolved`, `resolved_by` | |

---

## 4. Backend Services

| Service | Responsibility |
|:---|:---|
| `authService.ts` | Parker & admin login/register, JWT access + refresh token issuance |
| `onboardingService.ts` | 8-step wizard logic: facility creation → zones → cameras → empty lot capture → AI extraction → duplicate review → gates → pricing → complete. Includes `realignSlotZones()` |
| `allocationEngine.ts` | Finds nearest `AVAILABLE` slot in requested zone; creates `RESERVED` session |
| `gateScanService.ts` | `scanEntry()` (ANPR plate detection → allocation) and `scanExit()` (fee calculation → COMPLETED). Both validate gate type server-side |
| `sessionService.ts` | `confirmParked()` (RESERVED→ACTIVE), `confirmExit()` (calls `feeCalculator`) |
| `feeCalculator.ts` | `fee = max(minimum_fee, ceil(duration_minutes / 60) × hourly_rate)` with `grace_period_minutes` free |
| `cameraService.ts` | Camera CRUD + heartbeat |
| `detectionService.ts` | Stores runtime `Detection` records from cameras |
| `alertService.ts` | Create and resolve alerts |
| `reportService.ts` | Aggregated session statistics |
| `backgroundJobs.ts` | Periodic EXPIRED session cleanup |
| `MockAiAdapter` | Simulates `extractParkingBoxes()` and `detectPlateAtGate()` — no real model used yet |

---

## 5. API Endpoints Summary

All routes are prefixed with `/api/v1`.

### Auth (Parker)
| Method | Path | Auth | Description |
|:---|:---|:---|:---|
| POST | `/auth/register` | None | Register new parker |
| POST | `/auth/login` | None | Login, returns access + refresh tokens |
| POST | `/auth/refresh` | Refresh token | Rotate tokens |

### Auth (Admin)
| Method | Path | Auth | Description |
|:---|:---|:---|:---|
| POST | `/auth/admin/login` | None | Admin console login |

### Onboarding
| Method | Path | Auth | Description |
|:---|:---|:---|:---|
| GET | `/onboarding/status` | None | Current onboarding step + status |
| POST | `/onboarding/facility` | None | Step 1: Create facility + admin |
| POST | `/onboarding/zones` | Admin | Step 2: Create zones |
| POST | `/onboarding/cameras` | Admin | Step 3: Add cameras |
| POST | `/onboarding/capture-empty-lot` | Admin | Step 4: Store empty lot image URL |
| POST | `/onboarding/extract-boxes` | Admin | Step 5: AI mock extraction → RawSlotDetections |
| GET | `/onboarding/raw-detections` | Admin | Step 6: Get detections for review |
| POST | `/onboarding/raw-detections/:id/confirm` | Admin | Confirm detection → creates ParkingSlot |
| POST | `/onboarding/raw-detections/:id/reject` | Admin | Reject detection |
| POST | `/onboarding/raw-detections/:id/mark-duplicate` | Admin | Mark as duplicate |
| POST | `/onboarding/gates` | Admin | Step 7: Configure gates (idempotent) |
| POST | `/onboarding/pricing` | Admin | Step 8: Set pricing |
| POST | `/onboarding/complete` | Admin | Finalise → status = COMPLETED |
| GET | `/onboarding/summary` | Admin | Facility summary |
| POST | `/onboarding/realign-slot-zones` | Admin | Fix slot zone assignments post-onboarding |

### Parker App (Mobile)
| Method | Path | Auth | Description |
|:---|:---|:---|:---|
| GET | `/users/me` | Parker | Get own profile |
| PUT | `/users/me` | Parker | Update name/phone |
| GET | `/vehicles` | Parker | List own vehicles |
| POST | `/vehicles` | Parker | Register new vehicle |
| DELETE | `/vehicles/:id` | Parker | Remove vehicle |
| POST | `/gate-scan/entry` | Parker | Scan entry QR → allocate slot |
| POST | `/gate-scan/exit` | Parker | Scan exit QR → calculate fee |
| POST | `/sessions/:id/confirm-parked` | Parker | Mark session ACTIVE (timer starts) |
| GET | `/sessions/active` | Parker | Get current active session |
| GET | `/sessions/history` | Parker | Past sessions |

### Admin Console
| Method | Path | Auth | Description |
|:---|:---|:---|:---|
| GET | `/facilities` | Admin | List facilities |
| GET | `/zones` | Admin | List zones for facility |
| GET | `/slots` | Admin | List slots (with status) |
| GET | `/cameras` | Admin | List cameras |
| GET | `/gates` | Admin | List gates |
| GET | `/alerts` | Admin | List alerts |
| POST | `/alerts/:id/resolve` | Admin | Resolve alert |
| GET | `/reports/sessions` | Admin | Session statistics |

### WebSocket Events (`Socket.IO`)
- **Namespace `/dashboard`** — join with `joinFacility(facilityId)`
  - `slot_update` → `{ slotId, status }` — emitted on any slot status change
  - `session_update` → `{ sessionId, status }` — emitted on session state transition
- **Namespace `/alerts`** — join with `joinFacility(facilityId)`
  - `new_alert` → `{ alertId, type, description, severity }`

---

## 6. Onboarding Wizard (8 Steps)

The admin console's first-run flow (`/onboarding`). The `Facility.onboarding_status` must reach `COMPLETED` before any parking operations are possible.

| Step | UI Component | What Happens |
|:---|:---|:---|
| 1 | `StepFacility` | Creates `Facility` + first `AdminUser` (FACILITY_ADMIN) |
| 2 | `StepZones` | Creates `Zone` records (floor levels, names). Idempotent — shows existing if already done |
| 3 | `StepCameras` | Adds `Camera` records. Must include at least one `ANPR` camera per gate |
| 4 | `StepCapture` | Submits empty-lot image URL per camera |
| 5 | `StepExtract` | Calls AI mock → creates `RawSlotDetection` records |
| 6 | `StepDuplicates` | Admin reviews detections: confirm → `ParkingSlot` created; reject or mark duplicate |
| 7 | `StepGates` | Creates/replaces `Gate` records with ANPR camera assignment. QR payload encoded. Remove button per row |
| 8 | `StepPricing` / `StepReview` | Sets `hourly_rate`, `minimum_fee`, `grace_period_minutes`; calls `/onboarding/complete` |

**Back navigation**: Completed step badges are clickable. A "← Back" button appears from Step 3 onward. `createGates` is idempotent (deletes + recreates).

---

## 7. Mobile App — User Flow

```
Login / Register
       ↓
   Home Screen  ←──────────────────────────────┐
   (BrandMark, active session card, quick actions)    │
       ↓                                        │
  Scan Entry Gate QR                            │
       ↓                                        │
  Confirm Vehicle (plate edit)                  │
       ↓                                        │
  Slot Allocated Screen (8s auto-nav)           │
       ↓                                        │
  [confirmParked called → ACTIVE]               │
       ↓                                        │
  Active Session Screen (elapsed timer)         │
       ↓                                        │
  Scan Exit Gate QR                             │
       ↓                                        │
  Amount Due Screen ─────────────────────────────┘
       (Pay at Counter → go /home)
```

### QR Code Validation (multi-layer)
1. **QR payload** contains `{"gateId": N, "type": "ENTRY"|"EXIT"}`
2. **Client-side**: `scan_gate_screen` rejects EXIT QRs on entry; `scan_exit_screen` rejects ENTRY QRs on exit
3. **Server-side**: `gateScanService.scanEntry()` and `scanExit()` both verify `gate.gate_type` matches the operation

### Bottom Navigation
Three main screens share the `AppBottomNav` widget (tab 0=Home, 1=Bookings/History, 2=Profile). Navigating between tabs uses `context.go()`.

---

## 8. Design System

### Admin Console (Light Claymorphism)
- **Palette**: `--bg-base: #F0F3F8`, `--bg-surface: #FFFFFF`, `--brand: #2563EB`
- **Shadows**: `shadow-clay-raised` (white highlight + dark drop), `shadow-clay-inset` (for inputs), `shadow-clay-glow` (brand focus)
- **Radii**: `--radius-clay-lg: 18px`, `--radius-clay-md: 12px`, `--radius-clay-sm: 8px`
- Defined in `adminFrontend/src/index.css` as CSS custom properties + `@utility` classes

### Parker App ("ParkIt" — Light Theme)
- **Design tokens**: `Pk` class in `lib/theme.dart`
- **Palette**: `Pk.bg = #F5F7F6` (mint off-white), `Pk.primary = #1E7767` (teal), `Pk.cardDark = #13252C` (dark accent cards), `Pk.surface = white`
- **Typography**: `AppText` class — Google Fonts Roboto (welcTitle, cardTitle, subtitle, caption, formLabel, uppercaseLabel)
- **Logo**: `assets/images/parkit_logo.png` (shown in Home BrandMark + Login)
- **Shadows**: Subtle light-mode drop shadows (`clayRaised`, `clayRaisedSm`, `scanPanelShadow`)

---

## 9. Configuration & Environment Variables

### Backend `.env` (in `backend/.env`)

```env
# Database
DATABASE_URL=postgresql://parking_user:parking_pass@localhost:5432/smart_parking

# Server
PORT=4000
NODE_ENV=development

# CORS
CORS_ORIGIN=http://localhost:5173

# JWT — generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_ACCESS_SECRET=replace_with_a_long_random_secret_for_access_tokens
JWT_REFRESH_SECRET=replace_with_a_long_random_secret_for_refresh_tokens
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### Flutter App — Backend URL

Set in `App/lib/services/api_client.dart` line 10:
```dart
const _baseUrl = 'http://<YOUR_PC_IP>:4000/api/v1';
```
Change `<YOUR_PC_IP>` to your machine's local IP (e.g. `192.168.1.x`). The Android device and PC must be on the **same Wi-Fi network**.

---

## 10. Running the Applications

### Prerequisites
- Node.js v20+
- PostgreSQL running (or Docker: `docker-compose up -d`)
- Flutter SDK 3.x
- Android device / emulator connected

### 10.1 Backend

```bash
cd backend
npm install

# First time: create database tables
npx prisma migrate deploy

# Seed with facility + test users
npm run seed

# Start development server
npm run dev
# → http://localhost:4000
```

### 10.2 Admin Console

```bash
cd adminFrontend
npm install
npm run dev
# → http://localhost:5173
```

On first open (`localhost:5173`), the `Landing.tsx` page checks `onboarding_status`:
- If no facility → shows **Start Onboarding** button
- If facility exists + token present + IN_PROGRESS → redirects to `/onboarding`
- If COMPLETED + token → redirects to `/monitoring`
- If COMPLETED + no token → redirects to `/login`

### 10.3 Parker App

```bash
cd App
flutter pub get
flutter run -d <device_id>
# Run 'flutter devices' to see connected devices
```

---

## 11. Development Credentials & Seed Data

### Admin Console Logins (AdminUser table)

| Name | Email | Password | Role |
|:---|:---|:---|:---|
| Admin (seeded) | `admin@centralplaza.com` | `password123` | FACILITY_ADMIN |
| Security | `security@centralplaza.com` | `password123` | SECURITY_STAFF |

### Parker App Logins (User table)

| Name | Email | Password | Vehicle |
|:---|:---|:---|:---|
| Arjun Sharma | `arjun@test.com` | `password123` | KA01AB1001 (Swift) |
| Priya Nair | `priya@test.com` | `password123` | KA01AB1002 (Nexon EV) |
| Rahul Verma | `rahul@test.com` | `password123` | KA01AB1003 (Pulsar Bike) |
| Sneha Iyer | `sneha@test.com` | `password123` | — |
| Dev Anand | `dev@test.com` | `password123` | — |

> ⚠️ Admin credentials (`admin@centralplaza.com`) are **not valid** in the mobile app — it uses a separate `User` table with a different auth endpoint.

### Seeded Facility
- **Name**: Central Plaza Parking
- **Location**: Tech City, Innovation State
- **Slots**: 20 (mix of NORMAL, EV, ACCESSIBLE) across 3 zones
- **Zones**: Ground Floor (Floor 0), First Floor (Floor 1), Second Floor (Floor 2)
- **Gates**: Entry Gate (ID: 1, ENTRY type), Exit Gate (ID: 2, EXIT type)
- **Pricing**: ₹40/hour, ₹20 minimum, 15-minute grace period

### Live Sessions Created by Seed
- `arjun@test.com` → **RESERVED** session at slot S011
- `priya@test.com` → **ACTIVE** session at slot S012 (entered ~35 min ago)
- 10 **COMPLETED** historical sessions spread over the last 10 days

---

## 12. Testing

### Backend (Jest + Supertest)
```bash
cd backend
npm test
```

### Admin Frontend (Vitest + React Testing Library + MSW)
```bash
cd adminFrontend
npm run test
```

### Parker App (Flutter Test + Mocktail)
```bash
cd App
flutter test
```

---

## 13. Known Issues & Important Notes

| Issue | Status | Notes |
|:---|:---|:---|
| Cross-drive Gradle build | Workaround applied | `App/android/gradle.properties` has `kotlin.incremental=false` to handle E: vs C: drive Pub cache path difference |
| `mobile_scanner` KGP warning | Fixed | Upgraded to `^6.0.0` (Built-in Kotlin) |
| GoRouter crash on login error | Fixed | `router.dart` redirect uses `authValue.valueOrNull` instead of `.value` (which re-throws `AsyncError`) |
| Slot zone mismatch after onboarding | Fixed | `POST /onboarding/realign-slot-zones` + "Fix slot zones" button in Configuration > Slots |
| Confirm Parked not triggering | Fixed | `slot_allocated_screen.dart` calls `confirmParked()` before auto-navigating; `active_session_screen.dart` has a failsafe in `initState` |
| Dio verbose 401 message | Fixed | `_wrap()` in `api_client.dart` maps status codes to friendly strings; never uses `e.message` |
| AI integration | Completed | Python FastAPI microservices (`slot-extraction`, `live-monitor`, `anpr`) built to run Python CV scripts (`YOLOv8`, `EasyOCR`). `RealAiAdapter` proxies to these endpoints when `AI_ADAPTER=real`. |

---

## 14. AI Integration Roadmap

The system supports two AI modes, configurable via the `AI_ADAPTER` environment variable in the backend:

1. **`AI_ADAPTER=mock`**: Uses `MockAiAdapter` to return deterministic fake detections. Useful for rapid testing without GPU dependency.
2. **`AI_ADAPTER=real`**: Uses `RealAiAdapter` to communicate with three Python FastAPI microservices located in the `ml-services/` directory:
   - **`slot-extraction`** (Port 8001): Performs onboarding empty-lot extraction (returning polygons via `polygonPoints`).
   - **`anpr`** (Port 8002): Localizes and OCRs license plates at the gate.
   - **`live-monitor`** (Port 8003): Sidecar daemon consuming camera streams and calling `POST /api/v1/slots/:id/status` to push updates directly to the backend. Uses the layout created by the slot-extraction pipeline.

A **Camera Simulation Suite** (`simulationFrontend/`) is also included to provide a controllable UI for testing the pipeline end-to-end without real physical cameras.

---

## 15. Guidelines for Future AI Agent Sessions

When working on this repository:

1. **Auth system is dual-table**: `AdminUser` logs in via `POST /auth/admin/login`; `User` (parker) logs in via `POST /auth/login`. Never mix the two.

2. **GoRouter error safety**: Always use `authValue.valueOrNull` (not `.value`) when reading `AsyncValue` inside GoRouter's `redirect` callback to prevent `AsyncError` from crashing the navigation system.

3. **Onboarding is idempotent**: `createGates` deletes existing gates before recreating. `createZones` returns existing zones if present. This is intentional for back-navigation support.

4. **Slot zones**: After onboarding, if slots appear in wrong zones, call `POST /onboarding/realign-slot-zones` — this sets each slot's `zone_id` to match its `primary_camera.zone_id`.

5. **QR payload format**: Always `{"gateId": N, "type": "ENTRY"|"EXIT"}`. Both client and server validate the type.

6. **Socket rooms**: Always broadcast to `facility_${facilityId}`. Multi-facility isolation depends on this.

7. **Styling**:
   - Admin: Tailwind v4 with `@import "tailwindcss";` in `index.css`. Clay tokens are CSS custom properties.
   - App: Use `Pk.xxx` tokens and `AppText.xxx()` methods from `lib/theme.dart`. Never hardcode colors.

8. **Error messages**: All API errors go through `_wrap()` in `api_client.dart`. Add new status code mappings there.

9. **Fee formula**: `max(minimum_fee, ⌈(duration_minutes − grace_period_minutes) / 60⌉ × hourly_rate)`. Implemented in `feeCalculator.ts`.

10. **`Parkit_frontend/`** is a **UI prototype only** — it has no backend, uses `SharedPreferences` for local-only auth, and is not deployed. It served as the visual reference for the `App/` redesign.

# Parkit — Smart Parking System

A full-stack smart parking management system with a **Node.js backend**, **React admin console**, and **Flutter mobile app**.

> **Docs**: See [`docs/`](./docs) for the full technical document and handover notes.

---

## What's in this repo?

```
parkit-v01/
├── backend/          Node.js + Express + Prisma (REST API + Socket.IO)
├── adminFrontend/    React + Vite admin console (web)
├── App/              Flutter mobile app (Android/iOS)
└── docs/             Technical documents
```

---

## Prerequisites

| Tool | Version | Download |
|---|---|---|
| Node.js | 20+ | https://nodejs.org |
| npm | 9+ | (bundled with Node.js) |
| PostgreSQL | 15+ | https://www.postgresql.org/download |
| Flutter SDK | 3.x | https://docs.flutter.dev/get-started/install |
| Git | Any | https://git-scm.com |

> **Tip — PostgreSQL via Docker**: Run `docker-compose up -d` from the project root (requires Docker Desktop).

---

## 1. Clone the repository

```bash
git clone <repo-url>
cd parkit-v01
```

---

## 2. Backend Setup

```bash
cd backend
```

### 2a. Install dependencies

```bash
npm install
```

### 2b. Configure environment variables

Copy the example and edit it:

```bash
cp .env.example .env
```

Open `backend/.env` and set:

```env
DATABASE_URL="postgresql://postgres:<your-password>@localhost:5432/smart_parking"
PORT=4000
NODE_ENV=development
CORS_ORIGIN="http://localhost:5173"

# Generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_ACCESS_SECRET=<long-random-string>
JWT_REFRESH_SECRET=<another-long-random-string>

JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### 2c. Create the database and apply migrations

```bash
npx prisma migrate deploy
```

> If the database doesn't exist yet, Prisma will create it automatically when migrations run.

### 2d. Seed test data

The seeds are split into two independent files so you can use just what you need.

```bash
# Run both seeds (facility setup + mobile users) — typical for first-time dev setup
npm run seed

# Seed only the facility (zones, slots, cameras, gates, admin users, alerts)
npm run seed:facility

# Seed only mobile app users (requires facility seed to have run first)
npm run seed:users
```

### 2e. Start the development server

```bash
npm run dev
```

Backend runs at **http://localhost:4000**

---

## 3. Admin Console Setup

```bash
cd adminFrontend
npm install
npm run dev
```

Admin console runs at **http://localhost:5173**

### How the landing page routing works

The root `/` page calls `GET /api/v1/onboarding/status` and decides where to send you:

| Condition | Redirect |
|---|---|
| No facility in DB | Stay on `/` — "Start Onboarding" button is enabled |
| Facility exists, not logged in | → `/login` |
| Logged in, onboarding `IN_PROGRESS` | → `/onboarding` |
| Logged in, onboarding `COMPLETED` | → `/monitoring` |

> **Why does it go straight to `/login` after seeding?**
> The `seed:facility` script creates a facility with `onboarding_status = COMPLETED`.
> That means "a facility already exists" → landing page redirects to login. This is correct.
> To see the onboarding wizard you need a **blank database** (see Reset section below).

**Log in with**: `admin@centralplaza.com` / `password123`

---

## 4. Mobile App Setup

### 4a. Install Flutter dependencies

```bash
cd App
flutter pub get
```

### 4b. Set the backend URL

Open `App/lib/services/api_client.dart` and update the base URL to your **machine's LAN IP** (not `localhost` — the phone can't reach your Mac via `localhost`):

```dart
const _baseUrl = 'http://192.168.X.X:4000/api/v1';
//                        ^^^^^^^^^^^^ your machine's LAN IP
```

Find your LAN IP:
- **Mac**: `ifconfig | grep "inet " | grep -v 127` → look for the `192.168.x.x` line
- **Windows**: `ipconfig` → IPv4 Address under your Wi-Fi adapter

> Your phone and Mac must be on the **same Wi-Fi network**.

### 4c. iOS — Run on a physical device

1. Open `App/ios/Runner.xcworkspace` in Xcode
2. Under **Signing & Capabilities**, change the Bundle Identifier from `com.example.parkit` to something unique (e.g. `com.yourname.parkit`)
3. Set your Apple ID as the Team
4. Connect your iPhone, tap **Trust** when prompted
5. Click **Try Again** in the Signing panel
6. Then run from terminal:

```bash
flutter run -d <device-id>
```

### 4d. Android — Run on a physical device

1. Enable **Developer Options** (tap Build Number 7 times in Settings → About Phone)
2. Enable **USB Debugging**
3. Connect via USB and confirm the prompt on the phone
4. Verify: `flutter devices`

```bash
flutter run -d <device-id>
```

---

## 5. Default Credentials & Test Data

All passwords are `password123`.

### Admin Console

| Email | Role |
|---|---|
| `admin@centralplaza.com` | Facility Admin |
| `security@centralplaza.com` | Security Staff |

### Mobile App Users

| Email | Name | Vehicle Plate |
|---|---|---|
| `arjun@test.com` | Arjun Sharma | KA01AB1001 |
| `priya@test.com` | Priya Nair | KA01AB1002 |
| `rahul@test.com` | Rahul Verma | KA01AB1003 |
| `sneha@test.com` | Sneha Iyer | KA01AB1004 |
| `karthik@test.com` | Karthik Raj | KA01AB1005 |

> `arjun` has a live **RESERVED** session and `priya` has a live **ACTIVE** session after seeding, so the app home/map screens show real data immediately.

### Facility & Gates

| Entity | Details |
|---|---|
| Facility | Central Plaza Parking |
| Entry Gate | QR code: `ENTRY_GATE_1_QR` |
| Exit Gate | QR code: `EXIT_GATE_1_QR` |

---

## 6. Running Tests

### Backend

```bash
cd backend
npm test
```

### Admin Console

```bash
cd adminFrontend
npm run test
```

### Mobile App

```bash
cd App
flutter test
```

---

## 7. Reset & Fresh Start

### Full reset — wipe DB, re-run migrations, re-seed (both facility + users)

```bash
cd backend
npx prisma migrate reset --force
```

After this the landing page will go to `/login` because the seed creates a completed facility.

### Reset to empty DB — to go through onboarding again from scratch

```bash
cd backend
npm run test:db:reset        # drops DB + re-runs migrations, skips seed
```

Then open **http://localhost:5173** — no facility in the DB means the "Start Onboarding" button is active and the wizard is accessible.

> After completing the onboarding wizard you can run `npm run seed:users` to add mobile app test users without touching the facility data.

### Reset only mobile user data (keep facility intact)

There is no destructive script for this — all seeds use `upsert` so re-running is safe:

```bash
cd backend
npm run seed:users
```

---

## 8. Common Issues

See **[`docs/FAQ.md`](./docs/FAQ.md)** for the full troubleshooting guide.

| Symptom | Likely Cause | Fix |
|---|---|---|
| Backend crashes on start | Missing `.env` vars (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) | Check `backend/.env` |
| `prisma migrate` fails | Database doesn't exist | Prisma auto-creates it; check your `DATABASE_URL` credentials |
| App can't connect to backend | Using `localhost` in `api_client.dart` | Set your machine's LAN IP |
| iOS build: "No profiles found" | Bundle ID `com.example.parkit` is a placeholder | Change it to a unique ID in Xcode Signing panel |
| Flutter build fails: no space | Mac disk is full | Run `flutter clean && rm -rf ~/Library/Developer/Xcode/DerivedData` |
| Login gives 401 after DB reset | Seed didn't run | Run `npm run seed` |
| Landing page goes to login, not onboarding | Facility already exists in DB | Run `npm run test:db:reset` for a blank DB, then visit `/` |
| Admin console shows 500 on all routes | DB exists but schema not applied | Run `npx prisma migrate deploy` |

---

## 9. Project Documentation

| Document | Description |
|---|---|
| [`docs/FULL_TECHNICAL_DOCUMENT.md`](./docs/FULL_TECHNICAL_DOCUMENT.md) | Architecture, APIs, database schema, AI roadmap |
| [`docs/FAQ.md`](./docs/FAQ.md) | Troubleshooting guide |
| [`openapi.yaml`](./openapi.yaml) | OpenAPI 3.0 API specification |

---

## 10. Architecture at a Glance

```
Admin Console (React)  ──HTTP/WS──┐
                                   ├──► Backend (Node.js/Express) ──► PostgreSQL
Parkit App (Flutter)   ──HTTP──────┘        │
                                             └──► Socket.IO (real-time slot updates)
```

- **Backend** → port `4000`
- **Admin console** → port `5173`
- **Mobile app** → connects to backend over LAN

---

## 11. Making Changes

### Backend
- New route: `src/routes/` + `src/controllers/` + `src/services/`
- Schema change: edit `prisma/schema.prisma` → `npx prisma migrate dev --name <description>`
- Server hot-reloads on save (`ts-node-dev`)

### Admin Console
- Vite HMR — changes appear in browser instantly on save
- API calls in `src/api/`, pages in `src/pages/`

### Mobile App
- `r` in flutter terminal → hot reload (UI changes)
- `R` → hot restart (state/logic changes)
- New packages or native code changes require a full rebuild

---

*For questions, check the docs folder or open an issue in the repo.*

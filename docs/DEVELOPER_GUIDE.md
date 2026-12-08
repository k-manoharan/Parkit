# ParkIt — Developer Setup & Operations Guide

> **Last Updated:** September 2026 — covers ML integration, Simulation Suite, and Docker deployment.

---

## Port Reference

| Service | Local Dev Port | Docker Host Port | Notes |
|:---|:---|:---|:---|
| PostgreSQL | `5432` | `5432` | |
| Backend API | `4000` | `4000` | Express + Socket.IO |
| Admin Frontend | `5173` | `5173` | Vite (dev) / nginx (Docker) |
| Simulation Server | `5174` | `5174` | Express + Socket.IO |
| Simulation Frontend | `5175` | `5175` | Vite (dev) / nginx (Docker) |
| ML – Slot Extraction | `8001` | `8001` | FastAPI |
| ML – ANPR | `8002` | `8002` | FastAPI |
| ML – Live Monitor | `8003` | `8003` | FastAPI sidecar |

---

## Part 1 — Local Development (No Docker)

### Prerequisites

- Node.js v20+
- Python 3.10+
- PostgreSQL running (or `docker compose up db -d`)
- Flutter 3.x + Android device/emulator (for the mobile app)

---

### 1.1 Database

> **Docker users:** Docker Desktop must be **open and running** before any `docker compose` command.
> You'll see a whale icon in the system tray. Wait for it to stop animating.
> Verify Docker is ready: `docker info` — it should print engine info without errors.

```bash
# Option A: Docker Postgres only (start Docker Desktop first!)
docker compose up db -d

# Verify it started:
docker compose ps            # should show parkit_db as "healthy"

# Option B: Local Postgres — no Docker needed at all
psql -U postgres -c "CREATE USER parking_user WITH PASSWORD 'parking_pass';"
psql -U postgres -c "CREATE DATABASE smart_parking OWNER parking_user;"
```

---

### 1.2 Backend

```bash
cd backend
cp .env.example .env          # edit JWT secrets + DATABASE_URL if needed

npm install
npx prisma migrate deploy     # apply all migrations
npm run seed                  # seed facility, users, vehicles, sessions

npm run dev                   # → http://localhost:4000
```

**Environment variable — AI Adapter mode:**

| `AI_ADAPTER` | Behaviour |
|:---|:---|
| `mock` (default) | Uses `MockAiAdapter` — no Python required |
| `real` | Calls the three Python FastAPI microservices |

Set `AI_ADAPTER=real` in `.env` to activate the real ML pipeline.

---

### 1.3 Admin Frontend

```bash
cd adminFrontend
npm install
npm run dev                   # → http://localhost:5173
```

**Default login:** `admin@centralplaza.com` / `password123`

---

### 1.4 ML Microservices

> ⚠️ **Python Version Warning — Read Before Creating the venv**
>
> The `ml-services/requirements.txt` pins old package versions (e.g. `Pillow==10.2.0`, `numpy==1.26.4`) that have **no pre-built wheels for Python 3.13 or 3.14**. If you create the venv with the system default Python on a new machine and it happens to be 3.13+, pip will try to build from source and **fail** with errors like `KeyError: '__version__'`.
>
> **Always create the venv explicitly with Python 3.12:**
> ```bash
> # Check available Python versions first
> py -0          # Windows
> python3 --version   # Linux / macOS
>
> # Create venv with 3.12 explicitly
> py -3.12 -m venv venv        # Windows
> python3.12 -m venv venv      # Linux / macOS
> ```
> If Python 3.12 is not installed, download it from [python.org](https://www.python.org/downloads/) before continuing.

```bash
cd ml-services

# Windows — use Python 3.12 explicitly (see warning above)
py -3.12 -m venv venv
venv\Scripts\activate

# Linux / macOS — use Python 3.12 explicitly
python3.12 -m venv venv
source venv/bin/activate

pip install -r requirements.txt
```

Open three separate terminals (all inside the `ml-services/` directory with the venv active):

```bash
# Terminal 1 — Slot Extraction  (port 8001)
uvicorn slot-extraction.main:app --host 0.0.0.0 --port 8001 --reload

# Terminal 2 — ANPR  (port 8002)
uvicorn anpr.main:app --host 0.0.0.0 --port 8002 --reload

# Terminal 3 — Live Monitor sidecar  (port 8003)
uvicorn live-monitor.main:app --host 0.0.0.0 --port 8003 --reload
```

---

### 1.5 Simulation Suite

The simulation suite has **two processes**:

**Process 1 — Simulation Server** (serves mockfile media + WebSocket state)

```bash
cd simulationFrontend/server
node index.js                 # → http://localhost:5174
```

**Process 2 — Simulation Frontend** (React UI)

```bash
cd simulationFrontend
npm install
npm run dev                   # → http://localhost:5175
```

> **Note:** The simulation server runs on `5174` and the frontend on `5175`. Vite proxies `/api/simulation/*` from `5175` → `5174` automatically, so CORS is not an issue.

**Camera feeds served from `mockfiles/`:**

| Camera | Idle / Normal | During Entry | During Exit | Correctly Parked | Wrongly Parked |
|:---|:---|:---|:---|:---|:---|
| Entry Gate | `entry-cam.png` | `entry-cam-car.png` | `entry-cam.png` | `entry-cam.png` | `entry-cam.png` |
| Exit Gate | `exit-cam.png` | `exit-cam.png` | `exit-cam-car.png` | `exit-cam.png` | `exit-cam.png` |
| Parking Floor 1 | `cam-1-setup.mp4` | `cam-1-setup.mp4` | `cam-1-setup.mp4` | `correct-parking-img.png` | `cam-1-setup.mp4` |
| Parking Floor 2 | `cam-2-setup.mp4` | `cam-2-setup.mp4` | `cam-2-setup.mp4` | `cam-2-setup.mp4` | `wrong-parking-img.png` |

---

### 1.6 Parker Mobile App

```bash
cd App
flutter pub get

# Set the correct IP in lib/services/api_client.dart:
# const _baseUrl = 'http://<YOUR_PC_LAN_IP>:4000/api/v1';

flutter run -d <device_id>
# Run `flutter devices` to list connected devices
```

**Parker test accounts:** `arjun@test.com` / `priya@test.com` / `rahul@test.com` — all use password `password123`.

---

## Part 2 — Docker Deployment

A single `docker-compose.yml` at the repository root starts the **core stack** (6 services). ANPR and live-monitor are optional and stay off unless you pass `--profile optional`.

### 2.1 Prerequisites

- Docker Desktop (or Docker Engine + Docker Compose plugin) installed
- No local process already occupying ports `4000`, `5173`, `5174`, `5175`, `5432`, `8001–8003`

---

### 2.2 Start Everything

```bash
# Daily start (reuse existing images — seconds, not minutes)
docker compose up -d

# First time only, or after a Dockerfile / package change
docker compose up --build -d
```

Do **not** use `--build` every time. That rebuilds the slot-extraction image (downloads PyTorch) and is what made startup take several minutes.

Default stack:

| Container | URL |
|:---|:---|
| `parkit_db` | postgresql://localhost:5432 |
| `parkit_backend` | http://localhost:4000 |
| `parkit_admin` | http://localhost:5173 |
| `parkit_sim_server` | http://localhost:5174 |
| `parkit_sim_frontend` | http://localhost:5175 |
| `parkit_ml_slot` | http://localhost:8001 |

Optional (not started unless you ask):

```bash
docker compose --profile optional up -d ml_anpr ml_live_monitor
```

| Container | URL |
|:---|:---|
| `parkit_ml_anpr` | http://localhost:8002 |
| `parkit_ml_live` | http://localhost:8003 |

---

### 2.3 Stop Everything

```bash
docker compose down
```

To also **delete the database volume** (destructive — wipes all data):

```bash
docker compose down -v
```

---

### 2.4 Other Useful Docker Commands

```bash
# View live logs from all services
docker compose logs -f

# View logs from a specific service
docker compose logs -f backend
docker compose logs -f sim_server

# Restart a single service after a code change
docker compose up --build -d backend

# Run a one-off command inside a container
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run seed

# Check container health
docker compose ps

# Access the database via psql
docker compose exec db psql -U parking_user -d smart_parking
```

---

### 2.5 ⚠️ Before Going to Production

Update the following in `docker-compose.yml`:

| Variable | What to change |
|:---|:---|
| `JWT_ACCESS_SECRET` | Generate with: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `JWT_REFRESH_SECRET` | Same as above, different value |
| `CORS_ORIGIN` | Set to your actual domain(s) |
| `POSTGRES_PASSWORD` | Use a strong password |
| `NODE_ENV` | Set to `production` |

---

## Part 3 — End-to-End Test Walkthrough

1. Start all services (Docker or local dev)
2. Open **Admin Frontend** → `http://localhost:5173`
3. If no facility exists, complete the 8-step onboarding wizard
4. Open **Simulation Suite** → `http://localhost:5175`
5. Click **"Correct Parking Entry"** scenario
6. Open the **ParkIt mobile app** on your Android device
7. Tap **Scan Entry Gate QR** — scan the QR on the Admin Gates page
8. Confirm vehicle plate → receive slot allocation
9. In the Simulation Suite, click **Simulate Scan (Advance)** to progress the scenario
10. Observe the parking floor cameras switch from the empty video to the "Correctly Parked" image
11. The Live Monitor sidecar detects the change and pushes the updated slot status to the backend
12. The Admin Live Monitoring dashboard updates in real time via WebSocket

---

## Part 4 — Known Issues & Fixes

### KI-1 · `pip install` fails with `KeyError: '__version__'` (Pillow build error)

**Symptom:**
```
Getting requirements to build wheel ... error
KeyError: '__version__'
```

**Root cause:** `Pillow==10.2.0` and `numpy==1.26.4` (pinned in `ml-services/requirements.txt`) have no pre-built wheels for Python 3.13 / 3.14. When pip falls back to building from source, the old `setup.py` is incompatible with modern `setuptools`, causing the crash.

**Fix:** Delete the venv and recreate it with Python 3.12.
```bash
# Windows
Remove-Item -Recurse -Force venv
py -3.12 -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# Linux / macOS
rm -rf venv
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

---

### KI-2 · `npm run seed` fails with `Cannot find module './Final'` (Windows path with spaces)

**Symptom:**
```
Error: Cannot find module './Final'
```

**Root cause:** `backend/prisma/seed.ts` builds a shell command with `execSync(\`ts-node --transpile-only ${file}\`)`. On Windows, the repo path (`E:\Final Year Project\...`) contains spaces that the shell splits into separate arguments.

**Fix (already applied):** The file path is now quoted in backticks:
```ts
execSync(`ts-node --transpile-only "${file}"`, { stdio: 'inherit' });
```
If you ever move the repo to a path with spaces and the seed breaks again, apply this same quote fix.

---

### KI-3 · `docker compose up --build` fails on `admin_frontend` — TypeScript errors

**Symptom:** Docker build exits with TypeScript compiler errors like:
```
src/pages/Cameras.tsx: Module '"../api/cameras"' has no exported member 'getCameraSlotCoverages'
vite.config.ts: 'test' does not exist in type 'UserConfigExport'
'React' is declared but its value is never read.
```

**Root cause:** Stale imports referencing removed API functions (`getCameraSlotCoverages`, `confirmCameraSlotCoverage`), unused React/icon imports not caught locally (TSConfig is lenient in dev mode but strict in Docker's `tsc -b` build), and the wrong `defineConfig` import in `vite.config.ts` for vitest support.

**Fixes applied (already in codebase):**
- `vite.config.ts` — changed `from 'vite'` → `from 'vitest/config'` (includes `test` type definitions)
- `Cameras.tsx` — removed missing API imports; rewrote to use only `getCameras`
- `App.tsx`, test files — removed unused `React` imports
- `Layout.tsx` — removed unused `useMemo`
- `Facilities.tsx` — removed unused `deleteZone` import
- `Gates.tsx` — removed unused `ArrowRightLeft` import
- `Alerts.tsx` — removed unused `onNew` variable

**Prevention:** Run `npm run build` locally before `docker compose up --build` to catch TypeScript errors early:
```bash
cd adminFrontend
npm run build   # must exit 0 before Docker will succeed
```

---

## Part 5 — Architecture Reference

```
┌──────────────────────────────────────────────────────────────────┐
│                          Client Tier                             │
│   Admin Frontend :5173     Simulation UI :5175    Flutter App    │
└──────────┬────────────────────────┬──────────────────┬──────────┘
           │ REST + WebSocket        │ REST              │ REST
           ▼                        ▼                   ▼
┌──────────────────────────────────────────────────────────────────┐
│                       Backend API  :4000                         │
│   Express · Prisma · Socket.IO · AiAdapter (mock or real)        │
└──────┬───────────────┬────────────────────────────────┬──────────┘
       │               │                                │
       ▼               ▼                                ▼
  PostgreSQL    Simulation Server :5174          ML Microservices
    :5432       (serves mockfiles, WS)         Slot   ANPR   Live
                                               :8001  :8002  :8003
```

# TRACEPOINT — Defensive SOC Investigation Platform

TRACEPOINT is an offline defensive Security Operations Center (SOC) investigation console and telemetry backend. All hosts, identities, RFC 5737 documentation IP ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`), and events are synthetic; the platform performs **defensive-only** investigation and read-only what-if modeling with no real containment actions and no external or paid APIs.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Zustand, React Flow (`@xyflow/react`), ECharts (`src/`)
- **Backend:** Python 3.12, FastAPI, Pydantic v2 (`camelCase` JSON matching `src/types/security.ts`), SQLAlchemy 2.0, Alembic (`backend/`)
- **Data & Messaging:** PostgreSQL 16, Redis 7 (`docker-compose.yml`)
- **Security:** `bcrypt` password hashing, JWT bearer auth, role-based access (`analyst`, `senior_analyst`, `admin`), CORS restricted to frontend origins, input length/rate limits, persistent `audit_logs`

## Prerequisites

- Node.js (v20+ / v24+)
- Python 3.12 (or [`uv`](https://docs.astral.sh/uv/))
- Docker Desktop / Docker Compose (for PostgreSQL + Redis)

## Quick Start

### 1. Configure environment

```powershell
Copy-Item .env.example .env
```

Review `.env` and update `JWT_SECRET_KEY` and local dev analyst passwords if desired.

### 2. Install frontend dependencies & export the seed dataset

The canonical synthetic dataset (`seed = 42073`) is generated in TypeScript and exported to `backend/data/seed_42073.json`:

```powershell
npm install --legacy-peer-deps
npx tsx scripts/export_seed.ts
```

### 3. Run the backend (Docker Compose)

Starts PostgreSQL 16, Redis 7, runs `alembic upgrade head`, imports `seed_42073.json`, and serves the FastAPI app on `http://localhost:8000`:

```powershell
docker compose up --build
```

#### Alternative: Run backend locally without Dockerizing FastAPI

If PostgreSQL and Redis are running (e.g. `docker compose up -d postgres redis`):

```powershell
uv venv backend\.venv --python 3.12
uv pip install --python backend\.venv\Scripts\python.exe -e "backend[dev]"

cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed_loader
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. Run the frontend

In a separate terminal from the repository root:

```powershell
npm run dev
```

Open `http://localhost:3000`, launch the console, and sign in with one of the seeded local dev analyst accounts:

| Username | Role | Password env var |
|---|---|---|
| `sarah.lindqvist` | `senior_analyst` | `DEFAULT_ANALYST_PASSWORD` |
| `marcus.chen` | `analyst` | `DEFAULT_ANALYST_PASSWORD` |
| `priya.nair` | `analyst` | `DEFAULT_ANALYST_PASSWORD` |
| `david.okafor` | `admin` | `DEFAULT_ADMIN_PASSWORD` |

Default dev passwords are defined in `.env.example`.

## Running Tests & Checks

### Backend tests (Step 1 suite)

```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests\test_step1_api.py -v
```

### Frontend typecheck & production build

```powershell
npm run lint
npm run build
```

## Implemented API Endpoints (`/api/v1`)

- `GET /api/v1/health` — Database, Redis, and ML flag readiness check (unauthenticated)
- `POST /api/v1/auth/login` — Analyst authentication returning JWT bearer token
- `GET /api/v1/auth/me` — Current analyst profile
- `GET /api/v1/audit-logs` — Paginated analyst action audit log (`senior_analyst` / `admin`)
- `GET /api/v1/snapshot` — Full seeded/persisted dashboard snapshot (`incidents`, `alerts`, `events`, `assets`, `identities`, `dataSources`, `generatedAt`)
- `GET /api/v1/incidents/{incidentId}` — Incident detail by ID
- `GET /api/v1/events` — Filtered, paginated events (`q`, `severity`, `detectionMethod`, `category`, `incidentId`, `incidentOnly`, `limit`, `offset`)
- `GET /api/v1/events/batch?ids=...` — Fetch events by explicit ID list
- `PATCH /api/v1/alerts/{alertId}` — Persist alert triage status and assignee
- `GET /api/v1/notes` & `POST /api/v1/notes` — Persist analyst case notes
- `GET /api/v1/data-sources` — Data source health telemetry

## Project Structure

```text
tracepoint/
├── src/                        # React + TypeScript frontend
├── scripts/
│   └── export_seed.ts          # Exports TS seedGenerator(42073) to JSON
├── backend/
│   ├── alembic/                # Database migrations
│   ├── app/
│   │   ├── routers/            # FastAPI v1 route handlers
│   │   ├── config.py           # Environment settings
│   │   ├── database.py         # Async SQLAlchemy engine/session
│   │   ├── main.py             # FastAPI app & CORS setup
│   │   ├── models.py           # ORM models
│   │   ├── schemas.py          # Pydantic v2 camelCase schemas
│   │   ├── security.py         # Auth, bcrypt, RBAC, audit logging, rate limit
│   │   └── seed_loader.py      # Idempotent seed JSON & analyst loader
│   ├── data/seed_42073.json    # Exported synthetic dataset
│   ├── tests/                  # pytest suite
│   ├── Dockerfile
│   └── pyproject.toml
├── docker-compose.yml
└── .env.example
```

## Roadmap

- **Step 1 (Done):** PostgreSQL schema, Alembic migrations, TS seed export/import, auth/RBAC/audit logs, read/triage/notes endpoints, frontend API wiring.
- **Step 2 (Next):** Port `riskEngine.ts` and `simulationEngine.ts` to Python with exact golden-output parity and incident-driven containment targets.
- **Step 3:** `POST /events/ingest`, Redis Streams worker, deterministic rules, NetworkX correlation engine, WebSocket live stream, and demo replay script.
- **Step 4:** `scikit-learn` Isolation Forest trained on normal baseline traffic behind `USE_LIVE_ML_SCORE`.

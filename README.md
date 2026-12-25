# CloudOps — Cloud Incident Management System

CloudOps is a centralized full-stack **MERN** incident management platform built for cloud infrastructure, DevOps, and SRE teams as a technical assessment project for **Frigga Cloud Labs**.

### Live Demo
- **Frontend (Vercel):** https://cloudops-incident-manager.vercel.app/
- **Backend API (Render):** https://cloudops-incident-manager-4.onrender.com/api/v1
- **Health Check:** https://cloudops-incident-manager-4.onrender.com/api/v1/health *(verified `200 ok`, `database: "connected"`)*

> *Note: Render's free tier sleeps after ~15 minutes of inactivity, so the first request after idle may take 30–60 seconds to wake up.*

It models an end-to-end production incident response workflow — reporting, prioritizing, assigning, investigating, commenting, resolving, reopening, and auditing incidents — with real MongoDB aggregations, role-based access control, and automated tests.

---

## 1. Problem Statement

When cloud infrastructure degrades (API outages, database failovers, memory leaks, failed deployments), teams using scattered chat threads and spreadsheets lose track of severity, ownership, status history, resolution notes, and Mean Time to Resolution (MTTR).

## 2. Proposed Solution

CloudOps provides a single, minimal, high-signal operational workspace where:

- Every incident receives an atomic sequential ID (e.g., `INC-0001`).
- Backend-enforced lifecycle transitions prevent invalid state jumps and require resolution notes.
- Every state change, severity edit, assignment, comment, resolution, and reopen writes an immutable entry to an activity timeline.
- Dashboards and analytics compute KPIs and charts strictly from live MongoDB data — no fabricated numbers.

---

## 3. Core Features

- **Authentication & Authorization**: Register, login, logout, `GET /auth/me`, bcrypt password hashing, `HttpOnly` JWT cookies with JWT-bound `X-CSRF-Token` CSRF protection (plus Bearer support for API clients), public registration locked to `engineer`, Admin vs Engineer RBAC, and resource-level ownership checks.
- **Overview Dashboard**: Real database-driven KPIs (Total, Active, Critical Active, Resolved, Unassigned, MTTR), 4 Recharts visualizations (Severity, Status, 30-day Trends, Resolution Trends), Recent Incidents table, and Recent Activity feed with empty-state handling.
- **Incident Management**: Create, view, edit, delete (Admin only), assign/reassign (Admin only), change severity, transition statuses with enforced lifecycle rules, record mandatory resolution notes, reopen resolved/closed incidents, and post investigation comments.
- **Immutable Activity Timeline**: Append-only system log capturing actor, action, previous value, updated value, summary, and timestamp.
- **Search, Filtering & Server-Side Pagination**: Search by title, service, or `INC-XXXX`; filter by severity, status, category, assignee (including `unassigned`), and date range; semantic severity sorting; validated pagination (`limit <= 50`).
- **Team Management**: Registered engineer directory (no password hashes exposed) with aggregated assigned, active, and resolved counts plus Admin quick-assignment modal.
- **Analytics**: Date-range filtering (7d, 30d, 90d, All time), resolution metrics (avg/min/max), top affected services, category distribution, and engineer workload charts.
- **UI/UX**: Linear/Grafana-inspired dark and light themes, responsive sidebar drawer, skeletons, empty states, toast notifications, confirmation dialogs, and custom 404 page.

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router v7, Axios, Lucide React, Recharts, React Hook Form, Zod |
| **Backend** | Node.js, Express 5, MongoDB, Mongoose 8, JWT (`jsonwebtoken`), `bcrypt`, Zod, Helmet, CORS, Express Rate Limit, `cookie-parser`, Morgan |
| **Testing** | Vitest, Supertest, React Testing Library, `jsdom`, `mongodb-memory-server` |
| **Tooling & CI** | ESLint, Prettier, Git, GitHub Actions |
| **Deployment Ready** | MongoDB Atlas (Database), Render (Backend), Vercel (Frontend) |

---

## 5. Application Architecture

```mermaid
flowchart LR
    Client["React + Vite Client<br/>(Vercel / localhost:5173)"] -->|"JSON + HttpOnly JWT Cookie<br/>+ X-CSRF-Token"| API["Express 5 REST API<br/>(/api/v1)"]
    API --> MW["Security & Validation<br/>Helmet · CORS · RateLimit · NoSQL Sanitize · Auth · Zod"]
    MW --> Ctrl["Controllers"]
    Ctrl --> Svc["Services<br/>RBAC · Lifecycle · Counters · Aggregations"]
    Svc --> Models["Mongoose Models"]
    Models --> DB[("MongoDB<br/>Local / Atlas")]
```

Backend layers follow: **Request → Middleware → Controller → Service → Model → Database**.

---

## 6. Database Architecture

- **Users**: `name`, unique lowercase `email`, `passwordHash` (`select: false`), `role` (`admin` | `engineer`), `title`, `department`, `isActive`, timestamps.
- **Counters**: Atomic `_id: 'incident'` sequence generator ensuring collision-free `INC-XXXX` identifiers under concurrent requests.
- **Incidents**: Unique `incidentId`, `title`, `description`, `severity`, `status`, `category`, `affectedService`, `reportedBy` (ref User), `assignedTo` (ref User), `resolutionNotes`, `resolvedAt`, `closedAt`, `reopenCount`, `lastReopenedAt`, `isSampleData`, timestamps, plus compound/text indexes.
- **ActivityLogs**: Immutable audit entries referencing `incident` and `user`, storing `action`, `previousValue`, `updatedValue`, `summary`, and `createdAt`.
- **Comments**: Incident discussion notes referencing `incident` and `author` with timestamps.

See [`docs/architecture.md`](./docs/architecture.md) for the full ER diagram, index list, and lifecycle state machine.

---

## 7. Project Directory Structure

```text
cloudops-incident-manager/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── charts/
│   │   │   ├── common/
│   │   │   ├── dashboard/
│   │   │   └── incidents/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/
│   │   ├── createAdmin.js
│   │   └── seed.js
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── architecture.md
│   ├── api-documentation.md
│   ├── testing-report.md
│   ├── CODE0_TASKS.md
│   ├── code0-experience.md
│   ├── known-limitations.md
│   ├── INTERVIEW_PREPARATION.md
│   └── screenshots/
├── .github/workflows/ci.yml
├── render.yaml
├── PROGRESS.md
├── LICENSE
└── package.json
```

---

## 8. Prerequisites & Environment Variables

### Prerequisites
- Node.js `>= 20` (tested on Node `v25.5.0`)
- npm `>= 10`
- MongoDB (local MongoDB Community Server **or** MongoDB Atlas cluster URI)

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and fill in values (never commit `.env`):

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | `development`, `test`, or `production` | `development` |
| `PORT` | HTTP server port | `5000` |
| `MONGODB_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/cloudops` |
| `JWT_SECRET` | Random secret (`>= 32` chars required in prod) | _(generate securely)_ |
| `JWT_EXPIRES_IN` | Token lifetime | `24h` |
| `CLIENT_URL` | Comma-separated allowed CORS origins | `http://localhost:5173` |
| `COOKIE_NAME` | Session cookie name | `cloudops_token` |
| `COOKIE_SAME_SITE` | `lax` locally; `none` for cross-origin HTTPS prod | `lax` |
| `BCRYPT_SALT_ROUNDS` | Bcrypt cost factor | `12` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by `npm run create-admin` | _(optional)_ |
| `ALLOW_SAMPLE_SEED` | Must be `true` to seed when `NODE_ENV=production` | `false` |

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:
- `VITE_API_BASE_URL=/api/v1` locally (Vite proxies `/api` to `http://localhost:5000` so cookies stay same-origin).
- Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1` in Vercel production settings.

---

## 9. Local Setup & Run Instructions

```bash
# 1. Install dependencies (root, server, and client)
npm install
npm run install:all

# 2. Configure environment files
cp server/.env.example server/.env
cp client/.env.example client/.env
# Edit server/.env and set a strong JWT_SECRET and your MONGODB_URI

# 3. (Optional) Create an initial admin account securely via env vars
ADMIN_NAME="Site Admin" ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="<StrongPass123>" npm run create-admin

# 4. (Optional) Load repeatable sample data for local demo
# Generates a one-time random password (or set SEED_USER_PASSWORD in your shell)
npm run seed

# 5. Start both backend (port 5000) and frontend (port 5173)
npm run dev
```

Or run individually:
```bash
npm run dev:server
npm run dev:client
```

---

## 10. API Documentation

All routes are versioned under `/api/v1` (`health`, `auth`, `incidents`, `users`, `dashboard`, `analytics`).

Full request bodies, query parameters, authorization rules, and sample payloads are documented in [`docs/api-documentation.md`](./docs/api-documentation.md).

---

## 11. Testing Instructions & Verified Results

```bash
# Lint both apps
npm run lint

# Run backend tests (uses mongodb-memory-server)
npm run test:server

# Run frontend tests (Vitest + React Testing Library)
npm run test:client

# Build frontend production bundle
npm run build
```

> **Windows tip:** If `mongodb-memory-server` is slow downloading a MongoDB binary on the first run and MongoDB Server is already installed locally, set `MONGOMS_SYSTEM_BINARY` to your local `mongod.exe` path before running `npm run test:server`.

### Latest Verified Results
- Backend ESLint: **Passed** (0 errors, 0 warnings)
- Frontend ESLint: **Passed** (0 errors, 0 warnings)
- Backend API Tests (`server/tests/`): **39 / 39 passed** across 3 files (`incidents`: 18, `auth`: 13, `analytics`: 8)
- Frontend Tests (`client/tests/`): **9 / 9 passed** across 2 files (`components`: 6, `authAndUtils`: 3)
- Frontend Production Build (`vite build`): **Passed**
- Code coverage percentage: _Not yet measured._

Detailed test cases and bugs caught during testing are documented in [`docs/testing-report.md`](./docs/testing-report.md).

---

## 12. Screenshots

### CodeZero (`frigga.code0`) Engineering Review in VS Code
![CodeZero VS Code session inside cloudops-incident-manager](./docs/screenshots/codezero-session.jpg)

![CodeZero Final Engineering Review summary and verdict](./docs/screenshots/codezero-review-summary.png)

![CodeZero recommended improvements and file references](./docs/screenshots/codezero-review-recommendations.png)

_Additional live web app UI screenshots can be placed in `docs/screenshots/` and added here._

---

## 13. Deployment Instructions

> **Status:** Deployed and health-verified on **MongoDB Atlas**, **Render** (`https://cloudops-incident-manager-4.onrender.com`), and **Vercel** (`https://cloudops-incident-manager.vercel.app/`).

### Database (MongoDB Atlas)
1. Create an Atlas cluster and database user.
2. Restrict network access to your Render egress IPs (or `0.0.0.0/0` temporarily only during initial testing with strong credentials).
3. Copy the connection URI (`mongodb+srv://...`) into Render's `MONGODB_URI`.

### Backend (Render)
- Blueprint included in [`render.yaml`](./render.yaml).
- Root directory: `server`
- Build command: `npm ci`
- Start command: `npm start`
- Health check path: `/api/v1/health`
- Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (`>= 32` chars), `CLIENT_URL=https://cloudops-incident-manager.vercel.app`, and `COOKIE_SAME_SITE=none`.

### Frontend (Vercel)
- API proxy rewrite (`/api/v1/:path*` → Render), SPA rewrite, and security headers are included in [`client/vercel.json`](./client/vercel.json).
- Proxying `/api/v1/*` through Vercel keeps session cookies **first-party / same-origin**, preventing third-party cookie blocking in Chrome, Safari, Brave, and Incognito.
- Root directory: `client`
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_API_BASE_URL=/api/v1` (type: **Config**).

### Deployment Troubleshooting
- **Cookies not persisting in production:** Ensure HTTPS is enabled on both domains, `COOKIE_SAME_SITE=none`, `NODE_ENV=production`, and `CLIENT_URL` matches the exact Vercel origin (no trailing slash).
- **403 `CORS_ORIGIN_DENIED`:** Confirm the frontend origin is included in `CLIENT_URL` (comma-separated if adding preview URLs).
- **Health endpoint returns `503`:** Check Atlas URI, credentials, and IP allow-list.

---

## 14. AI Development Experience & Mandatory Code0 Activities

- Core scaffolding, backend/frontend implementation, automated tests, and documentation were developed iteratively and verified by running ESLint, Vitest, Supertest, React Testing Library, `vite build`, live local seeding, and live Vercel/Render/Atlas E2E checks.
- **Code0 / CodeZero VS Code extension (`frigga.code0` v2.3.9) activities — All 5 Completed:**
  Ran a read-only full-stack review inside VS Code using CodeZero (`GPT-6.3-Astra`, `asks first` mode) covering:
  1. **MongoDB Schema & Indexes** — Caught `assignedTo` string-vs-`ObjectId` aggregation bug (`sortBy=severity`) and 500-char reopen `reason` `ActivityLog.summary` overflow; fixed both and added ESR tie-breaker indexes.
  2. **Express 5 + Zod Validation** — Caught root-level `'body'` error fallback on query/params, unbounded `page`, and missing `startDate > endDate` check; refined all three.
  3. **React Incident Form A11y** — Added `aria-invalid`, `aria-describedby`, `required`, `aria-busy`, live `useWatch` character counters, higher-contrast error styling (`text-red-700 dark:text-red-400`), and inactive-assignee filtering.
  4. **Security Review** — Tightened CSRF comparison to hex-format validation + decoded 24-byte `Buffer` `timingSafeEqual`; documented public-registration access policy, session revocation, and Redis rate-limit trade-offs.
  5. **Automated Test Audit** — Added 9 new regression/edge-case tests (closing resolved & reopening closed, 500-char reopen reason, UTC `YYYY-MM-DD` `endDate` inclusivity, wrong vs right `currentPassword`, malformed/nonexistent/inactive `assignedTo`, `assignedTo + sortBy=severity`, inverted date range/deep page, and live character counter + `aria-describedby`).
  Full log with exact findings, verification steps, and outcomes: [`docs/code0-experience.md`](./docs/code0-experience.md).

---

## 15. Known Limitations & Future Improvements

See [`docs/known-limitations.md`](./docs/known-limitations.md) for current limitations (no live cloud integrations, in-memory rate limiting, regex search scale limits, major-version `npm audit` items on Mongoose 8 / Zod 3).

Potential future improvements:
- Upgrade `mongoose` to v9 and `zod` to v4 to resolve major-version `npm audit` advisories.
- Redis-backed rate limiter for multi-instance scaling.
- Refresh-token rotation and immediate session revocation.
- Route-based lazy loading (`React.lazy`) to split the Recharts bundle chunk.
- Webhook/Slack alerts for critical incidents and Playwright E2E CI checks.

---

## License

MIT License — see [`LICENSE`](./LICENSE).

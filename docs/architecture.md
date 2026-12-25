# CloudOps Architecture Documentation

## 1. System Overview

CloudOps is a centralized full-stack MERN (MongoDB, Express.js, React.js, Node.js) incident management platform designed for cloud infrastructure and DevOps teams. It models a production incident lifecycle from creation and triage through investigation, resolution, reopening, and post-incident auditing.

```mermaid
flowchart LR
    User["Engineer / Admin Browser"] --> React["React + Vite Client<br/>(Tailwind, Recharts, RHF, Zod)"]
    React -->|"HTTPS / JSON<br/>HttpOnly JWT Cookie + X-CSRF-Token"| Express["Express.js REST API<br/>(/api/v1)"]
    Express --> Middleware["Security & Validation Middleware<br/>(Helmet, CORS, RateLimit, NoSQL Sanitize, Auth, Zod)"]
    Middleware --> Controllers["Controllers<br/>(HTTP Mapping)"]
    Controllers --> Services["Services<br/>(Business Rules, RBAC, Lifecycle, Aggregations)"]
    Services --> Models["Mongoose Models<br/>(User, Incident, Counter, ActivityLog, Comment)"]
    Models --> Mongo["MongoDB<br/>(Local / Atlas)"]
```

## 2. Backend Layering

Every API request follows a predictable separation of concerns:

```text
Request -> Middleware -> Controller -> Service -> Model -> Database
```

- **Middleware (`server/src/middleware/`)**: Security headers (`helmet`), CORS allow-list, payload limits (`100kb`), IP rate limiting, NoSQL operator stripping/rejection, JWT cookie/bearer verification, JWT-bound CSRF validation, role checks, Zod request validation, and centralized error handling.
- **Controllers (`server/src/controllers/`)**: Extract validated inputs from `req.validated`, delegate to services, and return standardized JSON responses (`{ success, message?, data, meta? }`).
- **Services (`server/src/services/`)**: Own all business logic — password hashing, privilege-escalation protection, atomic `INC-XXXX` ID generation, resource-level authorization, status state-machine enforcement, automatic activity logging, and MongoDB aggregation pipelines.
- **Models (`server/src/models/`)**: Define strict Mongoose schemas, enums, references, immutability flags, `toJSON` transforms (stripping `passwordHash`), and query indexes.

## 3. Database Schema Design

### Collections

| Collection | Purpose | Key Design Decisions |
|---|---|---|
| `users` | Registered engineers & admins | Unique lowercase `email`; `passwordHash` has `select: false` and is stripped in `toJSON`; `role` restricted to `['admin', 'engineer']`. |
| `counters` | Atomic sequence generator | Single-document `findOneAndUpdate({ _id: 'incident' }, { $inc: { seq: 1 } }, { upsert: true, new: true })` prevents duplicate `INC-XXXX` IDs under concurrent creation requests. |
| `incidents` | Core incident records | Unique human-readable `incidentId` (`INC-0001`), enum-validated `severity`, `status`, and `category`, refs to `reportedBy` & `assignedTo`, `resolvedAt`/`closedAt`/`reopenCount` lifecycle fields, and `isSampleData` flag to isolate demo data. |
| `activitylogs` | Immutable audit timeline | All fields marked `immutable: true`; append-only (no update/delete endpoints exposed). Records `action`, `user`, `previousValue`, `updatedValue`, `summary`, and `createdAt`. |
| `comments` | Investigation discussion | Linked to `incident` and `author` with length validation and timestamps. |

### Key MongoDB Indexes

- **`users`**: unique `{ email: 1 }`, `{ role: 1, isActive: 1 }`, `{ name: 1 }`
- **`incidents`**:
  - unique `{ incidentId: 1 }`
  - compound `{ status: 1, severity: 1, createdAt: -1 }` (common list filter + newest sort)
  - `{ assignedTo: 1, status: 1 }` (team workload & assignee filter)
  - `{ category: 1, createdAt: -1 }`
  - `{ affectedService: 1 }`
  - `{ createdAt: -1 }` (default chronological listing and date-range trends)
  - `{ resolvedAt: 1 }` (MTTR and daily resolution trends)
  - text `{ title: 'text', incidentId: 'text', affectedService: 'text' }`
- **`activitylogs`**: `{ incident: 1, createdAt: -1 }`, `{ createdAt: -1 }`
- **`comments`**: `{ incident: 1, createdAt: 1 }`

### Entity Relationships

```mermaid
erDiagram
    USER ||--o{ INCIDENT : reports
    USER ||--o{ INCIDENT : "assigned to"
    USER ||--o{ ACTIVITY_LOG : performs
    USER ||--o{ COMMENT : writes
    INCIDENT ||--o{ ACTIVITY_LOG : tracks
    INCIDENT ||--o{ COMMENT : contains
    COUNTER ||--o{ INCIDENT : "generates incidentId"
```

## 4. Incident Lifecycle State Machine

Valid transitions enforced server-side in `server/src/services/incidentService.js`:

```mermaid
stateDiagram-v2
    [*] --> open
    open --> investigating
    open --> in_progress
    open --> resolved : requires resolutionNotes
    investigating --> open
    investigating --> in_progress
    investigating --> resolved : requires resolutionNotes
    in_progress --> investigating
    in_progress --> resolved : requires resolutionNotes
    resolved --> closed
    resolved --> open : reopen (+reopenCount, clears resolvedAt)
    resolved --> investigating : reopen (+reopenCount, clears resolvedAt)
    closed --> open : reopen (+reopenCount, clears resolvedAt)
    closed --> investigating : reopen (+reopenCount, clears resolvedAt)
```

## 5. Authentication, CSRF & Authorization Design

- **JWT Storage**: Stored inside an `HttpOnly` cookie (`cloudops_token`) with `SameSite=Lax` in local dev and `SameSite=None; Secure` in cross-origin HTTPS production. The frontend never persists tokens in `localStorage`.
- **CSRF Protection**: Each signed JWT embeds a random 24-byte `csrf` token. Login, registration, and `GET /auth/me` return this token in JSON; the React Axios client keeps it purely in memory and attaches `X-CSRF-Token` on `POST`, `PATCH`, `PUT`, and `DELETE` requests. Cookie-authenticated mutating requests without a timing-safe matching token are rejected with `403`.
- **Bearer Compatibility**: Automated API tests and CLI clients may also send `Authorization: Bearer <jwt>`, which does not trigger CSRF checks because browsers never attach `Authorization` headers automatically.
- **Role-Based & Resource-Level Authorization**:
  - Public `/auth/register` always persists `role: 'engineer'`.
  - **Admin**: full CRUD, assignment/reassignment, lifecycle control, delete with cascading cleanup.
  - **Engineer**: create incidents, view incidents/team/analytics, post comments, and modify/transition **only** incidents they reported or are assigned to.

## 6. Frontend Architecture

- **State & Contexts**: `AuthContext` (session bootstrap via `/auth/me`), `ThemeContext` (light/dark/system persisted in `localStorage`), `ToastContext` (accessible live notifications).
- **Routing**: React Router v7 with `ProtectedRoute` and `GuestRoute` wrappers plus a custom 404 page.
- **Forms & Validation**: React Hook Form paired with Zod schemas mirroring backend constraints for fast user feedback while still relying on backend enforcement as the source of truth.
- **Data Visualization**: Recharts responsive bar and area charts styled dynamically for light and dark themes, paired with empty states when datasets have zero records.
- **Local Dev Proxy**: Vite proxies `/api` to `http://localhost:5000`, keeping cookies same-origin during development.

## 7. Trade-Offs & Decisions

- **Express 5 Compatibility**: Express 5 makes `req.query` read-only. Instead of third-party mutating sanitizers (which fail on Express 5), CloudOps implements `preventNoSqlInjection` to recursively strip/reject `$` and `.` keys and stores Zod-validated outputs on `req.validated`.
- **Regex Search vs Full-Text `$text`**: MongoDB `$text` search matches whole stemmed words and does not easily match partial codes like `INC-00`. CloudOps escapes user input via `escapeRegex()` and applies case-insensitive regex matching across `title`, `incidentId`, and `affectedService`. For very large datasets (>1M docs), migrating to Atlas Search would be recommended.
- **Reopening and MTTR**: Reopening clears `resolvedAt` so actively recurring incidents are excluded from current resolved MTTR until re-resolved. Full resolution history remains visible in `activitylogs`.

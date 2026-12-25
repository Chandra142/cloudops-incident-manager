# CloudOps REST API Documentation

Base URL: `/api/v1`

## Response Format

### Success

```json
{
  "success": true,
  "message": "Optional status message",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 24,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "title", "message": "Title must be at least 5 characters" }
    ]
  }
}
```

## Authentication Mechanism

Protected endpoints accept either:
1. **HttpOnly cookie** `cloudops_token` (used by the web UI). State-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) MUST include header `X-CSRF-Token: <csrfToken>` returned by `/auth/login`, `/auth/register`, or `/auth/me`.
2. **Bearer token** header: `Authorization: Bearer <jwt>` (for API clients and automated tests).

---

## Health

### `GET /api/v1/health`
- Auth: Public
- Returns `200` when MongoDB is connected or `503` when disconnected.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "cloudops-api",
    "database": "connected",
    "uptimeSeconds": 124,
    "timestamp": "2026-12-25T18:00:00.000Z"
  }
}
```

---

## Authentication Endpoints

### `POST /api/v1/auth/register`
- Auth: Public (rate limited)
- Always assigns `role: "engineer"` (ignores any supplied `role` field).
- Request body:
```json
{
  "name": "Priya Menon",
  "email": "priya@example.com",
  "password": "Password123",
  "title": "Backend Engineer",
  "department": "API Platform"
}
```
- Responses: `201 Created`, `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`.

### `POST /api/v1/auth/login`
- Auth: Public (rate limited)
- Request body: `{ "email": "priya@example.com", "password": "Password123" }`
- Response `200 OK`: Sets `cloudops_token` HttpOnly cookie and returns `{ user, csrfToken }`.
- Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`.

### `POST /api/v1/auth/logout`
- Auth: Public
- Clears the `cloudops_token` cookie. Returns `200 OK`.

### `GET /api/v1/auth/me`
- Auth: Required
- Returns `{ user, csrfToken }` for the authenticated user.

---

## Incident Endpoints

All incident endpoints require authentication. Route parameter `:id` accepts either a MongoDB `ObjectId` or an incident code such as `INC-0001`.

### `GET /api/v1/incidents`
- Query parameters:
  - `page` (int >= 1, default `1`)
  - `limit` (int 1..50, default `10`)
  - `search` (matches title, incidentId, or affectedService)
  - `severity` (`critical` | `high` | `medium` | `low`)
  - `status` (`open` | `investigating` | `in_progress` | `resolved` | `closed`)
  - `category` (`server_downtime` | `api_failure` | `database_outage` | `deployment_failure` | `network_issue` | `performance` | `security` | `storage`)
  - `assignedTo` (user ObjectId or `unassigned`)
  - `affectedService` (partial match)
  - `startDate`, `endDate` (ISO date strings)
  - `sortBy` (`createdAt` | `updatedAt` | `severity` | `status` | `incidentId` | `title`)
  - `sortOrder` (`asc` | `desc`)
- Response: `200 OK` with `data: Incident[]` and pagination `meta`.

### `POST /api/v1/incidents`
- Auth: Engineer or Admin (only Admin may pass `assignedTo` for another user).
- Request body:
```json
{
  "title": "Production API Gateway 502 spikes",
  "description": "Elevated 502 errors observed on api-gateway pods in ap-south-1.",
  "severity": "critical",
  "category": "api_failure",
  "affectedService": "api-gateway",
  "assignedTo": null
}
```
- Responses: `201 Created`, `400 VALIDATION_ERROR`, `403 FORBIDDEN`.

### `GET /api/v1/incidents/:id`
- Returns single populated incident. Errors: `400 INVALID_IDENTIFIER`, `404 INCIDENT_NOT_FOUND`.

### `PATCH /api/v1/incidents/:id`
- Auth: Admin, reporter, or assigned engineer.
- Updatable fields: `title`, `description`, `severity`, `category`, `affectedService`.
- Automatically records `severity_changed` and/or `incident_updated` activity entries.

### `DELETE /api/v1/incidents/:id`
- Auth: **Admin only** (`403` for engineers).
- Deletes incident and cascades deletion of its `comments` and `activitylogs`.

### `PATCH /api/v1/incidents/:id/status`
- Auth: Admin, reporter, or assigned engineer.
- Request body:
```json
{
  "status": "resolved",
  "resolutionNotes": "Scaled worker pool and rolled back faulty canary release.",
  "reason": "Optional note when reopening"
}
```
- Enforces valid lifecycle transitions and requires `resolutionNotes` (min 10 chars) when transitioning to `resolved`.
- Errors: `400 INVALID_STATUS_TRANSITION`, `400 VALIDATION_ERROR`, `403 FORBIDDEN`.

### `PATCH /api/v1/incidents/:id/assign`
- Auth: **Admin only**.
- Request body: `{ "assignedTo": "<userId>" }` or `{ "assignedTo": null }` to unassign.

### `GET /api/v1/incidents/:id/activity`
- Returns chronologically descending immutable `ActivityLog[]` entries populated with `user`.

### `GET /api/v1/incidents/:id/comments`
- Returns chronologically ascending `Comment[]` entries populated with `author`.

### `POST /api/v1/incidents/:id/comments`
- Auth: Any authenticated user.
- Request body: `{ "content": "Scaled replica set and monitoring latency." }`
- Also records a `comment_added` activity entry.

---

## Users & Team Endpoints

### `GET /api/v1/users`
- Auth: Required
- Returns all users (excluding `passwordHash`) enriched with `stats: { assignedCount, activeCount, resolvedCount, criticalActiveCount }`.

### `GET /api/v1/users/:id`
- Auth: Required
- Returns user profile, workload stats, and 5 most recently updated assigned incidents.

### `PATCH /api/v1/users/me`
- Auth: Required
- Updatable fields: `name`, `title`, `department`, or password change (`currentPassword` + `newPassword`). Never allows modifying `role`.

---

## Dashboard & Analytics Endpoints

All dashboard and analytics endpoints require authentication and return real MongoDB-aggregated metrics.

| Endpoint | Query Params | Returns |
|---|---|---|
| `GET /api/v1/dashboard/summary` | — | Total, active, critical active, resolved, unassigned counts, `mttrHours`, `mttrMinutes`, `resolvedCountWithTimestamp`, `resolutionRate`, and 6 recent incidents. |
| `GET /api/v1/dashboard/activity` | `limit` (1..50, default 12) | Latest system activity logs populated with `user` and `incident`. |
| `GET /api/v1/analytics/severity` | `days`, `startDate`, `endDate` | Incident counts and percentages across all 4 severities. |
| `GET /api/v1/analytics/status` | `days`, `startDate`, `endDate` | Incident counts and percentages across all 5 statuses. |
| `GET /api/v1/analytics/trends` | `days`, `startDate`, `endDate` | Zero-filled daily time series (`date`, `created`, `critical`, `resolved`). |
| `GET /api/v1/analytics/resolution` | `days`, `startDate`, `endDate` | Avg/min/max resolution hours, top 10 affected services, category counts, daily resolution averages. |
| `GET /api/v1/analytics/workload` | `days`, `startDate`, `endDate` | Per-engineer `total`, `active`, `resolved`, and `critical` incident counts. |

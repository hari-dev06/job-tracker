# Job Tracker — Design Document

## Overview

A personal job application tracker web app. Log applications, store full JDs, track pipeline status, and visualize flows with Sankey diagrams. Single-user with password gate, hosted free on Vercel.

## Stack

- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Database:** Turso (serverless SQLite, 500MB free tier)
- **ORM:** libsql/client (Turso's native driver)
- **Charts:** D3-sankey (Sankey), Recharts (stats)
- **Auth:** bcrypt + httpOnly cookie (jose JWT), single password in env var
- **Hosting:** Vercel Hobby (free)
- **Font:** Geist (Vercel's font, included with Next.js)

## Architecture

```
┌─────────────┐     ┌────────────┐     ┌────────────┐
│  Next.js    │────▶│  API Routes │────▶│  Turso DB  │
│  App Router │     │  /api/*     │     │  (libsql)  │
└─────────────┘     └────────────┘     └────────────┘
       │
       │  Server Components (data fetch)
       │  Client Components (charts, forms)
       ▼
   Mobile-first Tailwind UI
```

- Server Components for data-fetching pages (dashboard, list)
- Client Components for interactive parts (forms, Sankey chart, edit)
- API routes handle all CRUD + authenticate via cookie on every request

## Auth

- `AUTH_PASSWORD` env var set on Vercel
- `/login` page: form POST to `/api/auth`, server compares bcrypt hash, sets httpOnly cookie with signed JWT (1 week expiry)
- Next.js middleware checks cookie on all routes except `/login`, redirects unauthenticated

## Data Model

```sql
CREATE TABLE applications (
  id         TEXT PRIMARY KEY,       -- uuid v4
  company    TEXT NOT NULL,
  role       TEXT NOT NULL,
  jd_url     TEXT,                   -- link to original posting
  jd_text    TEXT,                   -- full job description (pasted)
  source     TEXT,                   -- LinkedIn, Wellfound, referral, etc
  status     TEXT NOT NULL DEFAULT 'Saved',
  notes      TEXT,
  created_at TEXT NOT NULL,          -- ISO 8601, set on insert
  updated_at TEXT NOT NULL           -- ISO 8601, bumped on update
);
```

Status pipeline:
`Saved → Applied → Phone Screen → Interview → Offer → Accepted | Rejected`

## Pages

| Route | Type | Purpose |
|-------|------|---------|
| `/login` | Server | Password form, POST to `/api/auth` |
| `/` | Server + Client | Dashboard: Sankey + stats cards |
| `/applications` | Server | Sortable table of all apps |
| `/applications/new` | Client | Form: company, role, JD url, JD text, source, notes |
| `/applications/[id]` | Server + Client | Detail: full JD, status, edit link |
| `/applications/[id]/edit` | Client | Edit form (pre-filled) |

## Dashboard (Home Page)

**Stats cards** (top row):
- Total applications
- By status counts (saved, applied, phone screen, interview, offer)
- Response rate (replied ÷ applied × 100)
- Accepted count

**Sankey diagram** (middle):
- Left nodes: unique sources (dynamically from DB)
- Middle nodes: applicable statuses with flows > 0
- Right nodes: Accepted / Rejected
- Flow width proportional to count
- Color by source

**Recent applications** (bottom): last 5 entries as a compact list.

## Sankey Implementation

- Client component using `d3-sankey` (compute layout) + SVG rendering
- Data fetch via `useEffect` → `/api/applications?all=true`, transform on client
- Build nodes and links from source → status → outcome paths
- Responsive: SVG viewBox scales to container width

## API Routes

| Method | Route | Action |
|--------|-------|--------|
| POST | `/api/auth` | Verify password, set cookie |
| POST | `/api/auth/logout` | Clear cookie |
| GET | `/api/applications` | List all (optionally `?all=true` for Sankey data) |
| POST | `/api/applications` | Create new application |
| GET | `/api/applications/[id]` | Get single application |
| PUT | `/api/applications/[id]` | Update application |
| DELETE | `/api/applications/[id]` | Delete application |

## Schema Init

Auto-initialize on first request. On app startup (a lazy singleton), `lib/db.ts` runs `CREATE TABLE IF NOT EXISTS applications (...)` using the Turso client. This is idempotent and requires zero manual setup.

Turso setup steps:
1. Install Turso CLI: `curl -sSfL https://get.turso.dev | bash`
2. Login: `turso auth login`
3. Create DB: `turso db create job-tracker`
4. Get URL: `turso db show job-tracker --url`
5. Create token: `turso db tokens create job-tracker`
6. Set env vars in `.env.local`: `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`
7. On Vercel, add the same env vars in project settings

## Free Hosting Details

- **Vercel Hobby:** 100GB bandwidth, 6000 build min/month, custom domains (optional)
- **Turso Free:** 500MB storage, 1 billion rows read/month, 25 million rows written/month — more than enough for personal tracking
- Vercel + Turso integration: Turso connection string as `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` env vars

## Responsive

- Tailwind breakpoints: mobile-first, single column on phone, two-column stats on tablet, full layout on desktop
- Sankey re-renders on resize
- All forms stack vertically on small screens

## Future Considerations (Out of Scope for v1)

- CSV export/import
- Email reminders for follow-ups
- BCC email-to-tracker integration
- Tags / custom fields

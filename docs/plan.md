# Job Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal job application tracker with Sankey visualization, hosted on Vercel.

**Architecture:** Next.js App Router with Turso (serverless SQLite) backend. Single-password auth via httpOnly cookie. Dashboard with D3-sankey chart. Mobile-first Tailwind CSS.

**Tech Stack:** Next.js 14+, TypeScript, Tailwind CSS, Turso (libsql/client), D3-sankey, Recharts, jose (JWT), bcryptjs, Geist font.

## Global Constraints

- `AUTH_PASSWORD` env var for login (single password)
- `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` env vars for Turso
- All API routes check auth cookie before returning data
- DB auto-initializes on first request (CREATE TABLE IF NOT EXISTS)
- Mobile-first responsive Tailwind design
- No user registration system

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `.gitignore`, `.env.local`
- Create: `app/layout.tsx`, `app/globals.css`

- [ ] **Step 1: Create Next.js project**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @libsql/client bcryptjs jose d3 d3-sankey recharts
npm install -D @types/bcryptjs @types/d3 @types/d3-sankey
```

- [ ] **Step 3: Set up .gitignore**

```
touch .gitignore
```

Write to `.gitignore`:
```gitignore
# dependencies
/node_modules
/.pnp
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/sdks
!.yarn/versions

# env
.env.local
.env*.local

# next.js
/.next/
/out/

# misc
.DS_Store
*.pem
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# turbo
.turbopaths

# typescript
*.tsbuildinfo
next-env.d.ts
```

- [ ] **Step 4: Create .env.local**

```bash
cat > .env.local << 'EOF'
AUTH_PASSWORD=changeme
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=
EOF
```

- [ ] **Step 5: Set up root layout**

Read and verify `app/layout.tsx` has proper HTML structure with `globals.css` import. Set up Geist font from `next/font/google`:

```typescript
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Tracker",
  description: "Track your job applications",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 6: Initialize git and commit**

```bash
git init
git add .
git commit -m "chore: scaffold Next.js project"
```

---

### Task 2: Database Client + Schema Init

**Files:**
- Create: `lib/db.ts`

- [ ] **Step 1: Create the Turso client singleton**

Write `lib/db.ts`:
```typescript
import { createClient } from "@libsql/client";

const TURSO_DB_URL = process.env.TURSO_DATABASE_URL!;
const TURSO_DB_TOKEN = process.env.TURSO_AUTH_TOKEN!;

let db: ReturnType<typeof createClient> | null = null;
let initialized = false;

export function getDb() {
  if (!db) {
    db = createClient({ url: TURSO_DB_URL, authToken: TURSO_DB_TOKEN });
  }
  return db;
}

export async function initDb() {
  if (initialized) return;
  const db = getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS applications (
      id         TEXT PRIMARY KEY,
      company    TEXT NOT NULL,
      role       TEXT NOT NULL,
      jd_url     TEXT,
      jd_text    TEXT,
      source     TEXT,
      status     TEXT NOT NULL DEFAULT 'Saved',
      notes      TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  initialized = true;
}
```

- [ ] **Step 2: Test the setup (local verification)**

```bash
# Verify the file exists and compiles
npx tsc --noEmit lib/db.ts
```

- [ ] **Step 3: Commit**

```bash
git add lib/db.ts
git commit -m "feat: add Turso database client with auto-init"
```

---

### Task 3: Auth System

**Files:**
- Create: `lib/auth.ts`
- Create: `app/api/auth/route.ts`
- Create: `app/api/auth/logout/route.ts`
- Create: `app/login/page.tsx`
- Create: `middleware.ts`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Create auth helpers**

Write `lib/auth.ts`:
```typescript
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET || "fallback-secret-change-me");
const COOKIE_NAME = "session";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(): Promise<string> {
  const token = await new SignJWT({ authed: true })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(SECRET);
  return token;
}

export async function verifySession(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, SECRET);
    return true;
  } catch {
    return false;
  }
}

export async function getSession(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}
```

- [ ] **Step 2: Create login API route**

Write `app/api/auth/route.ts`:
```typescript
import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const { password } = await request.json();
  const storedHash = process.env.AUTH_PASSWORD_HASH;

  if (!storedHash) {
    // First-run: password is stored as plaintext in AUTH_PASSWORD
    const plaintext = process.env.AUTH_PASSWORD;
    if (!plaintext || password !== plaintext) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
  } else {
    const valid = await verifyPassword(password, storedHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }
  }

  const token = await createSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
  return response;
}
```

- [ ] **Step 3: Create logout API route**

Write `app/api/auth/logout/route.ts`:
```typescript
import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
```

- [ ] **Step 4: Create login page**

Write `app/login/page.tsx`:
```typescript
"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (res.ok) {
      router.push("/");
    } else {
      setError("Invalid password");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-lg border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Job Tracker</h1>
        <p className="text-sm text-gray-500">Enter your password to continue</p>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoFocus
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 5: Create auth middleware**

Write `middleware.ts`:
```typescript
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedPaths = ["/", "/applications"];
const authPath = "/login";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = request.cookies.get("session")?.value;
  const isAuthed = session ? true : false;

  if (!isAuthed && protectedPaths.some((p) => pathname.startsWith(p))) {
    const loginUrl = new URL(authPath, request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthed && pathname === authPath) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
```

- [ ] **Step 6: Commit**

```bash
git add lib/auth.ts app/api/auth/ app/login/ middleware.ts
git commit -m "feat: add password auth with login page and middleware"
```

---

### Task 4: Application CRUD API

**Files:**
- Create: `app/api/applications/route.ts`
- Create: `app/api/applications/[id]/route.ts`

- [ ] **Step 1: Create applications list + create route**

Write `app/api/applications/route.ts`:
```typescript
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getSession, verifySession } from "@/lib/auth";

async function checkAuth() {
  const token = await getSession();
  if (!token || !(await verifySession(token))) {
    return false;
  }
  return true;
}

export async function GET(request: Request) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();
  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "true";

  const result = all
    ? await db.execute("SELECT * FROM applications ORDER BY created_at DESC")
    : await db.execute("SELECT id, company, role, source, status, created_at, updated_at FROM applications ORDER BY created_at DESC");

  return NextResponse.json(result.rows);
}

export async function POST(request: Request) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();

  const { company, role, jd_url, jd_text, source, status, notes } = await request.json();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO applications (id, company, role, jd_url, jd_text, source, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [id, company, role, jd_url ?? null, jd_text ?? null, source ?? null, status ?? "Saved", notes ?? null, now, now],
  });

  return NextResponse.json({ id }, { status: 201 });
}
```

- [ ] **Step 2: Create single application routes**

Write `app/api/applications/[id]/route.ts`:
```typescript
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getSession, verifySession } from "@/lib/auth";

async function checkAuth() {
  const token = await getSession();
  if (!token || !(await verifySession(token))) return false;
  return true;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();
  const { id } = await params;
  const result = await db.execute({ sql: "SELECT * FROM applications WHERE id = ?", args: [id] });
  if (result.rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(result.rows[0]);
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();
  const { id } = await params;
  const { company, role, jd_url, jd_text, source, status, notes } = await request.json();
  const now = new Date().toISOString();

  await db.execute({
    sql: `UPDATE applications SET company = ?, role = ?, jd_url = ?, jd_text = ?, source = ?, status = ?, notes = ?, updated_at = ? WHERE id = ?`,
    args: [company, role, jd_url ?? null, jd_text ?? null, source ?? null, status ?? "Saved", notes ?? null, now, id],
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();
  const { id } = await params;
  await db.execute({ sql: "DELETE FROM applications WHERE id = ?", args: [id] });
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/applications/
git commit -m "feat: add application CRUD API routes"
```

---

### Task 5: Application List Page

**Files:**
- Create: `app/applications/page.tsx`
- Create: `components/application-table.tsx`

- [ ] **Step 1: Create application list page**

Write `app/applications/page.tsx`:
```typescript
import { getDb, initDb } from "@/lib/db";
import ApplicationTable from "@/components/application-table";

export default async function ApplicationsPage() {
  await initDb();
  const db = getDb();
  const result = await db.execute("SELECT id, company, role, source, status, created_at, updated_at FROM applications ORDER BY created_at DESC");
  const applications = result.rows.map((r: any) => ({
    id: r.id,
    company: r.company,
    role: r.role,
    source: r.source,
    status: r.status,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Applications</h1>
        <a href="/applications/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">+ New</a>
      </div>
      <ApplicationTable applications={applications} />
    </div>
  );
}
```

- [ ] **Step 2: Create application table component**

Write `components/application-table.tsx`:
```typescript
"use client";

import { useRouter } from "next/navigation";

const statusColors: Record<string, string> = {
  Saved: "bg-gray-100 text-gray-800",
  Applied: "bg-blue-100 text-blue-800",
  "Phone Screen": "bg-yellow-100 text-yellow-800",
  Interview: "bg-purple-100 text-purple-800",
  Offer: "bg-green-100 text-green-800",
  Accepted: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-red-100 text-red-800",
};

type Application = {
  id: string;
  company: string;
  role: string;
  source: string | null;
  status: string;
  created_at: string;
};

export default function ApplicationTable({ applications }: { applications: Application[] }) {
  const router = useRouter();

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b text-gray-500">
            <th className="pb-3 pr-4 font-medium">Company</th>
            <th className="pb-3 pr-4 font-medium">Role</th>
            <th className="hidden pb-3 pr-4 font-medium sm:table-cell">Source</th>
            <th className="pb-3 pr-4 font-medium">Status</th>
            <th className="hidden pb-3 font-medium md:table-cell">Date</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((app) => (
            <tr
              key={app.id}
              onClick={() => router.push(`/applications/${app.id}`)}
              className="cursor-pointer border-b hover:bg-gray-50"
            >
              <td className="py-3 pr-4 font-medium">{app.company}</td>
              <td className="py-3 pr-4 text-gray-600">{app.role}</td>
              <td className="hidden py-3 pr-4 text-gray-500 sm:table-cell">{app.source ?? "—"}</td>
              <td className="py-3 pr-4">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[app.status] || "bg-gray-100 text-gray-800"}`}>
                  {app.status}
                </span>
              </td>
              <td className="hidden py-3 text-gray-500 md:table-cell">{new Date(app.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
          {applications.length === 0 && (
            <tr>
              <td colSpan={5} className="py-12 text-center text-gray-400">No applications yet</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/applications/page.tsx components/application-table.tsx
git commit -m "feat: add application list page with table"
```

---

### Task 6: Application Create + Edit Forms

**Files:**
- Create: `components/application-form.tsx`
- Create: `app/applications/new/page.tsx`
- Create: `app/applications/[id]/edit/page.tsx`

- [ ] **Step 1: Create reusable application form**

Write `components/application-form.tsx`:
```typescript
"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

const statuses = ["Saved", "Applied", "Phone Screen", "Interview", "Offer", "Accepted", "Rejected"];

type ApplicationData = {
  company: string;
  role: string;
  jd_url: string;
  jd_text: string;
  source: string;
  status: string;
  notes: string;
};

export default function ApplicationForm({
  initialData,
  onSubmit,
  submitLabel = "Save",
}: {
  initialData?: Partial<ApplicationData>;
  onSubmit: (data: ApplicationData) => Promise<void>;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<ApplicationData>({
    company: initialData?.company ?? "",
    role: initialData?.role ?? "",
    jd_url: initialData?.jd_url ?? "",
    jd_text: initialData?.jd_text ?? "",
    source: initialData?.source ?? "",
    status: initialData?.status ?? "Saved",
    notes: initialData?.notes ?? "",
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    await onSubmit(form);
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Company *</label>
          <input
            required
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Role *</label>
          <input
            required
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Source</label>
          <input
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
            placeholder="LinkedIn, Wellfound, referral..."
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Job Posting URL</label>
        <input
          value={form.jd_url}
          onChange={(e) => setForm({ ...form, jd_url: e.target.value })}
          placeholder="https://..."
          className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Full Job Description</label>
        <textarea
          value={form.jd_text}
          onChange={(e) => setForm({ ...form, jd_text: e.target.value })}
          rows={10}
          className="w-full rounded-md border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
        <textarea
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          rows={3}
          className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Saving..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-md border px-6 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: Create the new application page**

Write `app/applications/new/page.tsx`:
```typescript
"use client";

import { useRouter } from "next/navigation";
import ApplicationForm from "@/components/application-form";

export default function NewApplicationPage() {
  const router = useRouter();

  async function handleSubmit(data: any) {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      router.push("/applications");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">New Application</h1>
      <ApplicationForm onSubmit={handleSubmit} submitLabel="Create" />
    </div>
  );
}
```

- [ ] **Step 3: Create the edit application page**

Write `app/applications/[id]/edit/page.tsx`:
```typescript
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ApplicationForm from "@/components/application-form";

export default function EditApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [initialData, setInitialData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/applications/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setInitialData(data);
        setLoading(false);
      });
  }, [id]);

  async function handleSubmit(data: any) {
    const res = await fetch(`/api/applications/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      router.push(`/applications/${id}`);
    }
  }

  if (loading) return <div className="p-8 text-center text-gray-400">Loading...</div>;
  if (!initialData) return <div className="p-8 text-center text-gray-400">Application not found</div>;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Edit Application</h1>
      <ApplicationForm initialData={initialData} onSubmit={handleSubmit} submitLabel="Update" />
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add components/application-form.tsx app/applications/new/ app/applications/\[id\]/edit/
git commit -m "feat: add create and edit application forms"
```

---

### Task 7: Application Detail Page

**Files:**
- Create: `app/applications/[id]/page.tsx`

- [ ] **Step 1: Create application detail page**

Write `app/applications/[id]/page.tsx`:
```typescript
import { getDb, initDb } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import ApplicationActions from "./actions";

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await initDb();
  const db = getDb();
  const result = await db.execute({ sql: "SELECT * FROM applications WHERE id = ?", args: [id] });
  if (result.rows.length === 0) notFound();

  const app = result.rows[0] as any;
  const created = new Date(app.created_at).toLocaleDateString();
  const updated = new Date(app.updated_at).toLocaleDateString();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/applications" className="mb-4 inline-block text-sm text-blue-600 hover:underline">← Back to applications</Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{app.company}</h1>
          <p className="text-lg text-gray-600">{app.role}</p>
        </div>
        <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800">{app.status}</span>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        {app.source && <div><span className="text-gray-500">Source</span><p>{app.source}</p></div>}
        <div><span className="text-gray-500">Created</span><p>{created}</p></div>
        <div><span className="text-gray-500">Updated</span><p>{updated}</p></div>
      </div>

      {app.jd_url && (
        <div className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-gray-500">Job Posting</h2>
          <a href={app.jd_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline break-all">
            {app.jd_url}
          </a>
        </div>
      )}

      {app.jd_text && (
        <div className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-gray-500">Job Description</h2>
          <pre className="whitespace-pre-wrap rounded-lg border bg-gray-50 p-4 text-sm font-mono">{app.jd_text}</pre>
        </div>
      )}

      {app.notes && (
        <div className="mb-8">
          <h2 className="mb-2 text-sm font-medium text-gray-500">Notes</h2>
          <p className="whitespace-pre-wrap text-sm">{app.notes}</p>
        </div>
      )}

      <ApplicationActions id={id} />
    </div>
  );
}
```

- [ ] **Step 2: Create actions component**

Write `app/applications/[id]/actions.tsx`:
```typescript
"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";

export default function ApplicationActions({ id }: { id: string }) {
  const router = useRouter();

  async function handleDelete() {
    if (!confirm("Delete this application?")) return;
    await fetch(`/api/applications/${id}`, { method: "DELETE" });
    router.push("/applications");
  }

  return (
    <div className="flex gap-3 border-t pt-6">
      <Link
        href={`/applications/${id}/edit`}
        className="rounded-md border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        Edit
      </Link>
      <button
        onClick={handleDelete}
        className="rounded-md border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
      >
        Delete
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/applications/\[id\]/page.tsx app/applications/\[id\]/actions.tsx
git commit -m "feat: add application detail page with edit/delete"
```

---

### Task 8: Dashboard — Stats Cards

**Files:**
- Create: `app/page.tsx`
- Create: `components/stats-cards.tsx`

- [ ] **Step 1: Create the dashboard page**

Write `app/page.tsx`:
```typescript
import { getDb, initDb } from "@/lib/db";
import StatsCards from "@/components/stats-cards";
import SankeyChart from "@/components/sankey-chart";
import Link from "next/link";

export default async function DashboardPage() {
  await initDb();
  const db = getDb();

  const result = await db.execute("SELECT * FROM applications ORDER BY created_at DESC");
  const applications = result.rows.map((r: any) => ({
    id: r.id,
    company: r.company,
    role: r.role,
    source: r.source,
    status: r.status,
    created_at: r.created_at,
  }));

  const total = applications.length;
  const byStatus = applications.reduce<Record<string, number>>((acc, app) => {
    acc[app.status] = (acc[app.status] || 0) + 1;
    return acc;
  }, {});
  const replied = applications.filter((a) => a.status !== "Saved" && a.status !== "Applied").length;
  const responseRate = total > 0 ? Math.round((replied / total) * 100) : 0;
  const accepted = byStatus["Accepted"] || 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex gap-3">
          <Link href="/applications" className="text-sm text-blue-600 hover:underline">All applications</Link>
          <Link href="/applications/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">+ New</Link>
        </div>
      </div>

      <StatsCards total={total} byStatus={byStatus} responseRate={responseRate} accepted={accepted} />
      <SankeyChart applications={applications} />

      <div className="mt-8">
        <h2 className="mb-4 text-lg font-semibold">Recent Applications</h2>
        <div className="space-y-2">
          {applications.slice(0, 5).map((app) => (
            <Link
              key={app.id}
              href={`/applications/${app.id}`}
              className="flex items-center justify-between rounded-lg border p-3 hover:bg-gray-50"
            >
              <div>
                <p className="font-medium">{app.company}</p>
                <p className="text-sm text-gray-500">{app.role}</p>
              </div>
              <span className="text-sm text-gray-400">{new Date(app.created_at).toLocaleDateString()}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create stats cards component**

Write `components/stats-cards.tsx`:
```typescript
const cards = [
  { key: "total", label: "Total Applications", color: "text-blue-600" },
  { key: "replied", label: "Response Rate", color: "text-green-600" },
  { key: "accepted", label: "Accepted", color: "text-emerald-600" },
];

export default function StatsCards({
  total,
  byStatus,
  responseRate,
  accepted,
}: {
  total: number;
  byStatus: Record<string, number>;
  responseRate: number;
  accepted: number;
}) {
  return (
    <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Total</p>
        <p className="text-2xl font-bold">{total}</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Response Rate</p>
        <p className="text-2xl font-bold">{responseRate}%</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Accepted</p>
        <p className="text-2xl font-bold">{accepted}</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Statuses</p>
        <div className="mt-1 space-y-0.5">
          {Object.entries(byStatus).map(([status, count]) => (
            <div key={status} className="flex justify-between text-xs">
              <span className="text-gray-500">{status}</span>
              <span className="font-medium">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx components/stats-cards.tsx
git commit -m "feat: add dashboard with stats cards"
```

---

### Task 9: Dashboard — Sankey Chart

**Files:**
- Create: `components/sankey-chart.tsx`

- [ ] **Step 1: Create the Sankey chart component**

Write `components/sankey-chart.tsx`:
```typescript
"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { sankey as d3Sankey, sankeyLinkHorizontal } from "d3-sankey";

const statusColors: Record<string, string> = {
  Saved: "#9ca3af",
  Applied: "#3b82f6",
  "Phone Screen": "#eab308",
  Interview: "#a855f7",
  Offer: "#22c55e",
  Accepted: "#10b981",
  Rejected: "#ef4444",
};

type App = {
  id: string;
  company: string;
  role: string;
  source: string | null;
  status: string;
};

export default function SankeyChart({ applications }: { applications: App[] }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || applications.length === 0) return;

    const width = svgRef.current.clientWidth;
    const height = 400;

    // Build nodes and links from source → status
    const sources = [...new Set(applications.map((a) => a.source || "Unknown"))];
    const statuses = [...new Set(applications.map((a) => a.status))];

    const nodes = [
      ...sources.map((s) => ({ name: s, category: "source" as const })),
      ...statuses.map((s) => ({ name: s, category: "status" as const })),
    ];

    const links: { source: number; target: number; value: number }[] = [];
    for (const source of sources) {
      for (const status of statuses) {
        const count = applications.filter((a) => (a.source || "Unknown") === source && a.status === status).length;
        if (count > 0) {
          links.push({
            source: nodes.findIndex((n) => n.name === source),
            target: nodes.findIndex((n) => n.name === status),
            value: count,
          });
        }
      }
    }

    const sankey = d3Sankey()
      .nodeWidth(20)
      .nodePadding(12)
      .extent([[20, 20], [width - 20, height - 20]]);

    const { nodes: sankeyNodes, links: sankeyLinks } = sankey({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }) as any;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg.append("g");

    // Links
    g.append("g")
      .selectAll("path")
      .data(sankeyLinks)
      .join("path")
      .attr("d", sankeyLinkHorizontal())
      .attr("fill", "none")
      .attr("stroke", "#d1d5db")
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", (d: any) => Math.max(1, d.width!));

    // Nodes
    g.append("g")
      .selectAll("rect")
      .data(sankeyNodes)
      .join("rect")
      .attr("x", (d: any) => d.x0!)
      .attr("y", (d: any) => d.y0!)
      .attr("width", (d: any) => d.x1! - d.x0!)
      .attr("height", (d: any) => d.y1! - d.y0!)
      .attr("fill", (d: any) => {
        if (d.category === "source") return "#6366f1";
        return statusColors[d.name] || "#9ca3af";
      })
      .attr("stroke", "#000")
      .attr("stroke-opacity", 0.1);

    // Labels
    g.append("g")
      .selectAll("text")
      .data(sankeyNodes)
      .join("text")
      .attr("x", (d: any) => (d.x0! < width / 2 ? d.x1! + 6 : d.x0! - 6))
      .attr("y", (d: any) => (d.y0! + d.y1!) / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", (d: any) => (d.x0! < width / 2 ? "start" : "end"))
      .attr("font-size", "12px")
      .attr("fill", "#374151")
      .text((d: any) => `${d.name} (${(d as any).value || 0})`);

  }, [applications]);

  if (applications.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center text-gray-400">
        Add applications to see your Sankey diagram
      </div>
    );
  }

  return (
    <div className="rounded-lg border p-4">
      <h2 className="mb-4 text-lg font-semibold">Pipeline Flow</h2>
      <svg ref={svgRef} width="100%" height="400" className="overflow-visible" />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/sankey-chart.tsx
git commit -m "feat: add Sankey diagram to dashboard"
```

---

### Task 10: Responsive Layout + Nav Bar

**Files:**
- Modify: `app/layout.tsx`
- Create: `components/nav.tsx`

- [ ] **Step 1: Create navigation component**

Write `components/nav.tsx`:
```typescript
import Link from "next/link";

export default function Nav() {
  return (
    <nav className="border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold">Job Tracker</Link>
        <div className="flex gap-4 text-sm">
          <Link href="/" className="text-gray-600 hover:text-gray-900">Dashboard</Link>
          <Link href="/applications" className="text-gray-600 hover:text-gray-900">Applications</Link>
        </div>
      </div>
    </nav>
  );
}
```

- [ ] **Step 2: Update layout to include nav**

Modify `app/layout.tsx` — add Nav component and conditional rendering (show Nav on all pages except login):
```typescript
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Nav from "@/components/nav";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Tracker",
  description: "Track your job applications",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-gray-50 font-sans antialiased">
        <Nav />
        {children}
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Hide nav on login page**

Update `app/login/page.tsx` to be a full standalone page (no Nav). The nav will appear on login page but that's fine since the user won't see it for long. Alternatively, we can add a check in the Nav component:

Modify `components/nav.tsx` to check pathname and hide on login:
```typescript
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Nav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <nav className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold">Job Tracker</Link>
        <div className="flex gap-4 text-sm">
          <Link href="/" className="text-gray-600 hover:text-gray-900">Dashboard</Link>
          <Link href="/applications" className="text-gray-600 hover:text-gray-900">Applications</Link>
        </div>
      </div>
    </nav>
  );
}
```

- [ ] **Step 4: Add Tailwind responsive polish**

Add to `app/globals.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

- [ ] **Step 5: Commit**

```bash
git add components/nav.tsx app/layout.tsx app/globals.css
git commit -m "feat: add responsive nav bar and layout polish"
```

---

### Task 11: Deploy to Vercel

- [ ] **Step 1: Set up Turso database**

```bash
# Install Turso CLI (if not already)
curl -sSfL https://get.turso.dev | bash

# Login and create DB
turso auth login
turso db create job-tracker
turso db show job-tracker --url   # copy URL
turso db tokens create job-tracker  # copy token
```

- [ ] **Step 2: Push to GitHub**

```bash
# Create repo on GitHub first, then:
git remote add origin <your-repo-url>
git branch -M main
git push -u origin main
```

- [ ] **Step 3: Deploy on Vercel**

1. Go to [vercel.com](https://vercel.com) and import the GitHub repo
2. Add environment variables in Vercel project settings:
   - `AUTH_PASSWORD` = your chosen password
   - `TURSO_DATABASE_URL` = from step 1
   - `TURSO_AUTH_TOKEN` = from step 1
3. Deploy — Vercel auto-detects Next.js
4. Visit the deployed URL, test login, test CRUD

- [ ] **Step 4: Final commit**

```bash
git add .
git commit -m "chore: ready for deployment"
git push
```

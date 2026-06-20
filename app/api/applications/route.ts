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

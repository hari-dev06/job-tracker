import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getSession, verifySession } from "@/lib/auth";

async function checkAuth() {
  const token = await getSession();
  if (!token || !(await verifySession(token))) return false;
  return true;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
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

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await initDb();
  const db = getDb();
  const { id } = await params;
  await db.execute({ sql: "DELETE FROM applications WHERE id = ?", args: [id] });
  return NextResponse.json({ ok: true });
}

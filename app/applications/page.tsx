import { getDb, initDb } from "@/lib/db";
import ApplicationTable from "@/components/application-table";

export const dynamic = "force-dynamic";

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
        <h1 className="text-2xl font-bold dark:text-white">Applications</h1>
        <a href="/applications/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">+ New</a>
      </div>
      <ApplicationTable applications={applications} />
    </div>
  );
}

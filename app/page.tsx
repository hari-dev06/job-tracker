import { getDb, initDb } from "@/lib/db";
import StatsCards from "@/components/stats-cards";
import SankeyChart from "@/components/sankey-chart";
import Link from "next/link";

export const dynamic = "force-dynamic";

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
        <h1 className="text-2xl font-bold dark:text-white">Dashboard</h1>
        <div className="flex gap-3">
          <Link href="/applications" className="text-sm text-blue-600 hover:underline dark:text-blue-400">All applications</Link>
          <Link href="/applications/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">+ New</Link>
        </div>
      </div>

      <StatsCards total={total} byStatus={byStatus} responseRate={responseRate} accepted={accepted} />
      <SankeyChart applications={applications} />

      <div className="mt-8">
        <h2 className="mb-4 text-lg font-semibold dark:text-white">Recent Applications</h2>
        <div className="space-y-2">
          {applications.slice(0, 5).map((app) => (
            <Link
              key={app.id}
              href={`/applications/${app.id}`}
              className="flex items-center justify-between rounded-lg border p-3 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            >
              <div>
                <p className="font-medium dark:text-white">{app.company}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{app.role}</p>
              </div>
              <span className="text-sm text-gray-400 dark:text-gray-500">{new Date(app.created_at).toLocaleDateString()}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

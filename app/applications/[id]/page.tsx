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
      <Link href="/applications" className="mb-4 inline-block text-sm text-blue-600 hover:underline dark:text-blue-400">← Back to applications</Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold dark:text-white">{app.company}</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">{app.role}</p>
        </div>
        <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800 dark:bg-blue-900 dark:text-blue-200">{app.status}</span>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        {app.source && <div><span className="text-gray-500 dark:text-gray-400">Source</span><p className="dark:text-gray-200">{app.source}</p></div>}
        <div><span className="text-gray-500 dark:text-gray-400">Created</span><p className="dark:text-gray-200">{created}</p></div>
        <div><span className="text-gray-500 dark:text-gray-400">Updated</span><p className="dark:text-gray-200">{updated}</p></div>
      </div>

      {app.jd_url && (
        <div className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-gray-500 dark:text-gray-400">Job Posting</h2>
          <a href={app.jd_url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline dark:text-blue-400 break-all">
            {app.jd_url}
          </a>
        </div>
      )}

      {app.jd_text && (
        <div className="mb-6">
          <h2 className="mb-2 text-sm font-medium text-gray-500 dark:text-gray-400">Job Description</h2>
          <pre className="whitespace-pre-wrap rounded-lg border bg-gray-50 p-4 text-sm font-mono dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">{app.jd_text}</pre>
        </div>
      )}

      {app.notes && (
        <div className="mb-8">
          <h2 className="mb-2 text-sm font-medium text-gray-500 dark:text-gray-400">Notes</h2>
          <p className="whitespace-pre-wrap text-sm dark:text-gray-200">{app.notes}</p>
        </div>
      )}

      <ApplicationActions id={id} />
    </div>
  );
}

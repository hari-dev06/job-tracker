"use client";

import { useRouter } from "next/navigation";

const statusColors: Record<string, string> = {
  Saved: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
  Applied: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "Phone Screen": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  Interview: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  Offer: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  Accepted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  Rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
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
          <tr className="border-b text-gray-500 dark:border-gray-700 dark:text-gray-400">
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
              className="cursor-pointer border-b hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50"
            >
              <td className="py-3 pr-4 font-medium dark:text-white">{app.company}</td>
              <td className="py-3 pr-4 text-gray-600 dark:text-gray-300">{app.role}</td>
              <td className="hidden py-3 pr-4 text-gray-500 sm:table-cell dark:text-gray-400">{app.source ?? "—"}</td>
              <td className="py-3 pr-4">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[app.status] || "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200"}`}>
                  {app.status}
                </span>
              </td>
              <td className="hidden py-3 text-gray-500 md:table-cell dark:text-gray-400">{new Date(app.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
          {applications.length === 0 && (
            <tr>
              <td colSpan={5} className="py-12 text-center text-gray-400 dark:text-gray-500">No applications yet</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

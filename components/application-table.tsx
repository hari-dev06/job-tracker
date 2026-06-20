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

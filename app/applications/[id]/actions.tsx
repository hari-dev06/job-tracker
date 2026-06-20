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
    <div className="flex gap-3 border-t pt-6 dark:border-gray-700">
      <Link
        href={`/applications/${id}/edit`}
        className="rounded-md border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800"
      >
        Edit
      </Link>
      <button
        onClick={handleDelete}
        className="rounded-md border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
      >
        Delete
      </button>
    </div>
  );
}

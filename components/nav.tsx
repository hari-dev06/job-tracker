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

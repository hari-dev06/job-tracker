"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./theme-toggle";

export default function Nav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <nav className="border-b bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold dark:text-white">Job Tracker</Link>
        <div className="flex items-center gap-2">
          <div className="flex gap-4 text-sm">
            <Link href="/" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100">Dashboard</Link>
            <Link href="/applications" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100">Applications</Link>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
}

"use client";

import { useRouter } from "next/navigation";
import ApplicationForm from "@/components/application-form";

export default function NewApplicationPage() {
  const router = useRouter();

  async function handleSubmit(data: any) {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      router.push("/applications");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">New Application</h1>
      <ApplicationForm onSubmit={handleSubmit} submitLabel="Create" />
    </div>
  );
}

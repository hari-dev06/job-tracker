export default function StatsCards({
  total,
  byStatus,
  responseRate,
  accepted,
}: {
  total: number;
  byStatus: Record<string, number>;
  responseRate: number;
  accepted: number;
}) {
  return (
    <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Total</p>
        <p className="text-2xl font-bold">{total}</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Response Rate</p>
        <p className="text-2xl font-bold">{responseRate}%</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Accepted</p>
        <p className="text-2xl font-bold">{accepted}</p>
      </div>
      <div className="rounded-lg border p-4">
        <p className="text-sm text-gray-500">Statuses</p>
        <div className="mt-1 space-y-0.5">
          {Object.entries(byStatus).map(([status, count]) => (
            <div key={status} className="flex justify-between text-xs">
              <span className="text-gray-500">{status}</span>
              <span className="font-medium">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

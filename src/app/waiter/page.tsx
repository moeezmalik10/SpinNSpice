import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";

const STATUS_STYLE: Record<string, string> = {
  VACANT: "border-neutral-200 bg-white text-neutral-500",
  SEATED: "border-blue-300 bg-blue-50 text-blue-800",
  ORDERING: "border-amber-300 bg-amber-50 text-amber-800",
  BILL_REQUESTED: "border-purple-300 bg-purple-50 text-purple-800",
};

export default async function WaiterTableGridPage() {
  const tables = await prisma.diningTable.findMany({ orderBy: { label: "asc" } });

  return (
    <div>
      <AutoRefresh intervalMs={5000} />
      <AppHeader title="Table Service" />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {tables.map((t) => (
            <Link
              key={t.id}
              href={`/waiter/${t.id}`}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl border-2 shadow-sm transition hover:shadow-md ${STATUS_STYLE[t.status] ?? STATUS_STYLE.VACANT}`}
            >
              <span className="text-2xl font-bold">{t.label}</span>
              <span className="text-xs font-medium uppercase tracking-wide">{t.status.replace("_", " ")}</span>
              <span className="mt-1 text-xs opacity-70">{t.seats} seats</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}

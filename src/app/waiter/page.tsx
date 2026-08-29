import Link from "next/link";
import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { AutoRefresh } from "@/components/auto-refresh";
import { badgeClass, type BadgeTone } from "@/lib/ui";

const STATUS_STYLE: Record<string, string> = {
  VACANT: "border-border bg-surface text-faint",
  SEATED: "border-info/40 bg-info-soft text-info",
  ORDERING: "border-warning/40 bg-warning-soft text-warning",
  BILL_REQUESTED: "border-purple/40 bg-purple-soft text-purple",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  VACANT: "neutral",
  SEATED: "info",
  ORDERING: "warning",
  BILL_REQUESTED: "purple",
};

export default async function WaiterTableGridPage() {
  const tables = await prisma.diningTable.findMany({ orderBy: { label: "asc" } });
  const counts = tables.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <AutoRefresh intervalMs={5000} />
      <AppShell title="Table Service" subtitle={`${tables.length} tables on the floor`}>
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="mb-5 flex flex-wrap gap-2">
            {(["VACANT", "SEATED", "ORDERING", "BILL_REQUESTED"] as const).map((s) => (
              <span key={s} className={badgeClass(STATUS_TONE[s])}>
                {counts[s] ?? 0} {s.replace("_", " ")}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {tables.map((t) => (
              <Link
                key={t.id}
                href={`/waiter/${t.id}`}
                className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 shadow-sm transition hover:shadow-lg hover:shadow-black/20 ${STATUS_STYLE[t.status] ?? STATUS_STYLE.VACANT}`}
              >
                <span className="text-2xl font-bold">{t.label}</span>
                <span className="text-xs font-medium tracking-wide uppercase">{t.status.replace("_", " ")}</span>
                <span className="mt-1 flex items-center gap-1 text-xs opacity-70">
                  <Users className="h-3 w-3" />
                  {t.seats} seats
                </span>
              </Link>
            ))}
          </div>
        </main>
      </AppShell>
    </div>
  );
}

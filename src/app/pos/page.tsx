import Link from "next/link";
import { Plus, Receipt, UtensilsCrossed, ShoppingBag, Store } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { AutoRefresh } from "@/components/auto-refresh";
import { cardClass, badgeClass } from "@/lib/ui";
import { formatCurrency } from "@/lib/format";

const TYPE_ICON: Record<string, typeof UtensilsCrossed> = {
  DINE_IN: UtensilsCrossed,
  TAKEAWAY: ShoppingBag,
  WALK_IN: Store,
};

const STATUS_TONE = {
  OPEN: "info",
  BILL_REQUESTED: "purple",
} as const;

export default async function PosPage() {
  const activeOrders = await prisma.order.findMany({
    where: { status: { in: ["OPEN", "BILL_REQUESTED"] } },
    include: { items: true, table: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <AutoRefresh intervalMs={5000} />
      <AppShell title="Cashier POS" subtitle="Walk-in, takeaway & table checkout">
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
          <Link
            href="/pos/new"
            className="flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-4 text-center text-lg font-semibold text-black shadow-lg shadow-accent/10 transition hover:bg-accent-hover"
          >
            <Plus className="h-5 w-5" />
            New Walk-in / Takeaway Order
          </Link>

          <section className={cardClass}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text">Active Orders</h2>
              <span className={badgeClass("neutral")}>{activeOrders.length} open</span>
            </div>
            {activeOrders.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <Receipt className="h-8 w-8 text-faint" />
                <p className="text-sm text-faint">No active orders right now.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {activeOrders.map((o) => {
                  const total = o.items
                    .filter((i) => i.status !== "CANCELLED")
                    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
                  const Icon = TYPE_ICON[o.type] ?? Store;
                  return (
                    <Link
                      key={o.id}
                      href={`/pos/${o.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-surface-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-text">
                            #{o.id} · {o.table ? `Table ${o.table.label}` : o.type.replace("_", " ")}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span className="text-xs text-faint">{o.items.length} items</span>
                            <span className={badgeClass(STATUS_TONE[o.status as keyof typeof STATUS_TONE] ?? "neutral")}>
                              {o.status.replace("_", " ")}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-text">{formatCurrency(total)}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </AppShell>
    </div>
  );
}

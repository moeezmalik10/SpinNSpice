import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { cardClass } from "@/lib/ui";
import { formatCurrency } from "@/lib/format";

export default async function PosPage() {
  const activeOrders = await prisma.order.findMany({
    where: { status: { in: ["OPEN", "BILL_REQUESTED"] } },
    include: { items: true, table: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <AutoRefresh intervalMs={5000} />
      <AppHeader title="Cashier POS" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <Link
          href="/pos/new"
          className="block rounded-xl bg-orange-600 px-6 py-4 text-center text-lg font-semibold text-white shadow-sm hover:bg-orange-700"
        >
          + New Walk-in / Takeaway Order
        </Link>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Active Orders</h2>
          {activeOrders.length === 0 ? (
            <p className="text-sm text-neutral-400">No active orders right now.</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {activeOrders.map((o) => {
                const total = o.items
                  .filter((i) => i.status !== "CANCELLED")
                  .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
                return (
                  <Link
                    key={o.id}
                    href={`/pos/${o.id}`}
                    className="flex items-center justify-between py-3 hover:bg-neutral-50"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">
                        #{o.id} · {o.table ? `Table ${o.table.label}` : o.type}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {o.items.length} items · {o.status.replace("_", " ")}
                      </p>
                    </div>
                    <span className="font-semibold text-neutral-900">{formatCurrency(total)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

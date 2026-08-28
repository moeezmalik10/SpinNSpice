import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { CloseShiftForm } from "@/components/close-shift-form";
import { cardClass } from "@/lib/ui";
import { formatCurrency, formatQty } from "@/lib/format";

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function DashboardPage() {
  const today = todayStr();
  const dayFrom = new Date(`${today}T00:00:00`);
  const dayTo = new Date(`${today}T23:59:59.999`);

  const [
    ingredients,
    balanceRows,
    tables,
    todaysPaidOrders,
    auditLog,
    eodReports,
  ] = await Promise.all([
    prisma.ingredient.findMany(),
    prisma.stockMovement.groupBy({ by: ["ingredientId", "location"], _sum: { quantity: true } }),
    prisma.diningTable.findMany({ orderBy: { label: "asc" } }),
    prisma.order.findMany({
      where: { status: "PAID", closedAt: { gte: dayFrom, lte: dayTo } },
      include: { items: { include: { menuItem: true } } },
    }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { actor: true } }),
    prisma.eodReport.findMany({ orderBy: { businessDate: "desc" }, take: 10 }),
  ]);

  const balances = new Map<string, number>();
  for (const row of balanceRows) balances.set(`${row.ingredientId}:${row.location}`, row._sum.quantity ?? 0);

  const mainStoreValue = ingredients.reduce(
    (sum, ing) => sum + (balances.get(`${ing.id}:MAIN_STORE`) ?? 0) * ing.weightedAvgCost,
    0
  );
  const kitchenBufferValue = ingredients.reduce(
    (sum, ing) => sum + (balances.get(`${ing.id}:KITCHEN_BUFFER`) ?? 0) * ing.weightedAvgCost,
    0
  );

  let todayRevenue = 0;
  let todayFoodCost = 0;
  const perItem = new Map<string, { name: string; qty: number; revenue: number; foodCost: number }>();
  for (const order of todaysPaidOrders) {
    for (const item of order.items) {
      if (item.status === "CANCELLED") continue;
      todayRevenue += item.unitPrice * item.quantity;
      todayFoodCost += (item.unitFoodCost ?? 0) * item.quantity;
      const entry = perItem.get(item.menuItemId) ?? { name: item.menuItem.name, qty: 0, revenue: 0, foodCost: 0 };
      entry.qty += item.quantity;
      entry.revenue += item.unitPrice * item.quantity;
      entry.foodCost += (item.unitFoodCost ?? 0) * item.quantity;
      perItem.set(item.menuItemId, entry);
    }
  }
  const todayProfit = todayRevenue - todayFoodCost;
  const tableCounts = tables.reduce<Record<string, number>>((acc, t) => {
    acc[t.status] = (acc[t.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <AppHeader title="Manager Dashboard" />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className={cardClass}>
            <p className="text-xs uppercase tracking-wide text-neutral-500">Main Store Value</p>
            <p className="text-xl font-bold text-neutral-900">{formatCurrency(mainStoreValue)}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs uppercase tracking-wide text-neutral-500">Kitchen Buffer Value</p>
            <p className="text-xl font-bold text-neutral-900">{formatCurrency(kitchenBufferValue)}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs uppercase tracking-wide text-neutral-500">Today&apos;s Revenue</p>
            <p className="text-xl font-bold text-neutral-900">{formatCurrency(todayRevenue)}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs uppercase tracking-wide text-neutral-500">Today&apos;s Profit</p>
            <p className={`text-xl font-bold ${todayProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
              {formatCurrency(todayProfit)}
            </p>
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Active Tables</h2>
          <div className="flex gap-4 text-sm">
            {["VACANT", "SEATED", "ORDERING", "BILL_REQUESTED"].map((s) => (
              <span key={s} className="text-neutral-600">
                <span className="font-semibold text-neutral-900">{tableCounts[s] ?? 0}</span> {s.replace("_", " ")}
              </span>
            ))}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">
            Profit by Item (today) — Revenue − Recipe Food Cost
          </h2>
          {perItem.size === 0 ? (
            <p className="text-sm text-neutral-400">No sales yet today.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-500">
                  <th className="py-2 pr-4">Item</th>
                  <th className="py-2 pr-4">Qty</th>
                  <th className="py-2 pr-4">Revenue</th>
                  <th className="py-2 pr-4">Food Cost</th>
                  <th className="py-2 pr-4">Margin</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(perItem.values()).map((row) => (
                  <tr key={row.name} className="border-b border-neutral-100">
                    <td className="py-2 pr-4 text-neutral-900">{row.name}</td>
                    <td className="py-2 pr-4 text-neutral-600">{row.qty}</td>
                    <td className="py-2 pr-4 text-neutral-600">{formatCurrency(row.revenue)}</td>
                    <td className="py-2 pr-4 text-neutral-600">{formatCurrency(row.foodCost)}</td>
                    <td className="py-2 pr-4 font-medium text-emerald-600">
                      {formatCurrency(row.revenue - row.foodCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">End-of-Day Closing</h2>
          <CloseShiftForm defaultDate={today} />

          {eodReports.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-500">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Cash</th>
                    <th className="py-2 pr-4">Card</th>
                    <th className="py-2 pr-4">Wallet</th>
                    <th className="py-2 pr-4">Issued</th>
                    <th className="py-2 pr-4">Consumed</th>
                    <th className="py-2 pr-4">Waste</th>
                    <th className="py-2 pr-4">Net Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {eodReports.map((r) => (
                    <tr key={r.id} className="border-b border-neutral-100">
                      <td className="py-2 pr-4 text-neutral-900">{r.businessDate}</td>
                      <td className="py-2 pr-4 text-neutral-600">{formatCurrency(r.totalCashSales)}</td>
                      <td className="py-2 pr-4 text-neutral-600">{formatCurrency(r.totalCardSales)}</td>
                      <td className="py-2 pr-4 text-neutral-600">{formatCurrency(r.totalDigitalWalletSales)}</td>
                      <td className="py-2 pr-4 text-neutral-600">{formatQty(r.totalStockIssuedValue)}</td>
                      <td className="py-2 pr-4 text-neutral-600">{formatQty(r.totalStockConsumedValue)}</td>
                      <td className="py-2 pr-4 text-red-600">{formatCurrency(r.totalWasteValue)}</td>
                      <td
                        className={`py-2 pr-4 font-semibold ${r.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}
                      >
                        {formatCurrency(r.netProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Audit Trail</h2>
          {auditLog.length === 0 ? (
            <p className="text-sm text-neutral-400">No audited actions yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {auditLog.map((entry) => (
                <li key={entry.id} className="flex justify-between border-b border-neutral-100 pb-2">
                  <span className="text-neutral-700">
                    <span className="font-medium text-neutral-900">{entry.actor.name}</span> {entry.action}{" "}
                    {entry.details && <span className="text-neutral-400">— {entry.details}</span>}
                  </span>
                  <span className="whitespace-nowrap text-neutral-400">{entry.createdAt.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

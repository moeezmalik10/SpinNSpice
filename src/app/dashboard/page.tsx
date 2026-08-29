import { Warehouse, Package, TrendingUp, DollarSign, ClipboardList } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { CloseShiftForm } from "@/components/close-shift-form";
import { cardClass, badgeClass, type BadgeTone } from "@/lib/ui";
import { formatCurrency, formatQty } from "@/lib/format";

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const TABLE_STATUS_TONE: Record<string, BadgeTone> = {
  VACANT: "neutral",
  SEATED: "info",
  ORDERING: "warning",
  BILL_REQUESTED: "purple",
};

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

  const kpis = [
    { label: "Main Store Value", value: formatCurrency(mainStoreValue), icon: Warehouse, tone: "neutral" as const },
    { label: "Kitchen Buffer Value", value: formatCurrency(kitchenBufferValue), icon: Package, tone: "neutral" as const },
    { label: "Today's Revenue", value: formatCurrency(todayRevenue), icon: DollarSign, tone: "info" as const },
    {
      label: "Today's Profit",
      value: formatCurrency(todayProfit),
      icon: TrendingUp,
      tone: todayProfit >= 0 ? ("success" as const) : ("danger" as const),
    },
  ];

  const KPI_ICON_TONE: Record<string, string> = {
    neutral: "bg-surface-2 text-muted",
    info: "bg-info-soft text-info",
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
  };
  const KPI_VALUE_TONE: Record<string, string> = {
    neutral: "text-text",
    info: "text-text",
    success: "text-success",
    danger: "text-danger",
  };

  return (
    <div>
      <AppShell title="Manager Dashboard" subtitle={`Business date ${today}`}>
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {kpis.map((kpi) => (
              <div key={kpi.label} className={cardClass}>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-medium tracking-wide text-faint uppercase">{kpi.label}</p>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${KPI_ICON_TONE[kpi.tone]}`}>
                    <kpi.icon className="h-4 w-4" />
                  </span>
                </div>
                <p className={`text-xl font-bold ${KPI_VALUE_TONE[kpi.tone]}`}>{kpi.value}</p>
              </div>
            ))}
          </section>

          <section className={cardClass}>
            <h2 className="mb-3 text-sm font-semibold text-text">Active Tables</h2>
            <div className="flex flex-wrap gap-2">
              {(["VACANT", "SEATED", "ORDERING", "BILL_REQUESTED"] as const).map((s) => (
                <span key={s} className={badgeClass(TABLE_STATUS_TONE[s])}>
                  {tableCounts[s] ?? 0} {s.replace("_", " ")}
                </span>
              ))}
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">
              Profit by Item (today) — Revenue − Recipe Food Cost
            </h2>
            {perItem.size === 0 ? (
              <p className="text-sm text-faint">No sales yet today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-semibold tracking-wide text-faint uppercase">
                      <th className="py-2 pr-4">Item</th>
                      <th className="py-2 pr-4">Qty</th>
                      <th className="py-2 pr-4">Revenue</th>
                      <th className="py-2 pr-4">Food Cost</th>
                      <th className="py-2 pr-4">Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(perItem.values()).map((row) => (
                      <tr key={row.name} className="border-b border-border/60">
                        <td className="py-2 pr-4 text-text">{row.name}</td>
                        <td className="py-2 pr-4 text-muted">{row.qty}</td>
                        <td className="py-2 pr-4 text-muted">{formatCurrency(row.revenue)}</td>
                        <td className="py-2 pr-4 text-muted">{formatCurrency(row.foodCost)}</td>
                        <td className="py-2 pr-4 font-medium text-success">
                          {formatCurrency(row.revenue - row.foodCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">End-of-Day Closing</h2>
            <CloseShiftForm defaultDate={today} />

            {eodReports.length > 0 && (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-semibold tracking-wide text-faint uppercase">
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
                      <tr key={r.id} className="border-b border-border/60">
                        <td className="py-2 pr-4 text-text">{r.businessDate}</td>
                        <td className="py-2 pr-4 text-muted">{formatCurrency(r.totalCashSales)}</td>
                        <td className="py-2 pr-4 text-muted">{formatCurrency(r.totalCardSales)}</td>
                        <td className="py-2 pr-4 text-muted">{formatCurrency(r.totalDigitalWalletSales)}</td>
                        <td className="py-2 pr-4 text-muted">{formatQty(r.totalStockIssuedValue)}</td>
                        <td className="py-2 pr-4 text-muted">{formatQty(r.totalStockConsumedValue)}</td>
                        <td className="py-2 pr-4 text-danger">{formatCurrency(r.totalWasteValue)}</td>
                        <td className={`py-2 pr-4 font-semibold ${r.netProfit >= 0 ? "text-success" : "text-danger"}`}>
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
            <div className="mb-4 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-faint" />
              <h2 className="text-sm font-semibold text-text">Audit Trail</h2>
            </div>
            {auditLog.length === 0 ? (
              <p className="text-sm text-faint">No audited actions yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {auditLog.map((entry) => (
                  <li key={entry.id} className="flex justify-between border-b border-border/60 pb-2">
                    <span className="text-muted">
                      <span className="font-medium text-text">{entry.actor.name}</span> {entry.action}{" "}
                      {entry.details && <span className="text-faint">— {entry.details}</span>}
                    </span>
                    <span className="text-faint whitespace-nowrap">{entry.createdAt.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      </AppShell>
    </div>
  );
}

import { AlertTriangle, Flame, ChefHat } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { AutoRefresh } from "@/components/auto-refresh";
import { KdsQueueCard } from "@/components/kds-queue-card";
import { RecipeForm } from "@/components/recipe-form";
import { RecipeManager } from "@/components/recipe-manager";
import { cardClass, badgeClass } from "@/lib/ui";
import { formatQty } from "@/lib/format";

export default async function KdsPage() {
  const [items, balanceRows, ingredients, menuItems] = await Promise.all([
    prisma.orderItem.findMany({
      where: { status: { in: ["NEW", "IN_PREP"] }, order: { status: { in: ["OPEN", "BILL_REQUESTED"] } } },
      include: { menuItem: true, order: { include: { table: true } } },
      orderBy: { placedAt: "asc" },
    }),
    prisma.stockMovement.groupBy({
      by: ["ingredientId"],
      where: { location: "KITCHEN_BUFFER" },
      _sum: { quantity: true },
    }),
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.menuItem.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { currentRecipe: { include: { ingredients: { include: { ingredient: true } } } } },
    }),
  ]);

  const kitchenBalance = new Map(balanceRows.map((r) => [r.ingredientId, r._sum.quantity ?? 0]));
  const lowStock = ingredients.filter((i) => (kitchenBalance.get(i.id) ?? 0) < i.reorderLevel);

  const newItems = items.filter((i) => i.status === "NEW");
  const inPrepItems = items.filter((i) => i.status === "IN_PREP");

  return (
    <div>
      <AutoRefresh intervalMs={3000} />
      <AppShell title="Kitchen Display System" subtitle={`${items.length} tickets in the queue`}>
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
          {lowStock.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Low kitchen stock: {lowStock.map((i) => i.name).join(", ")}</span>
            </div>
          )}

          <section>
            <div className="mb-3 flex items-center gap-2">
              <Flame className="h-4 w-4 text-warning" />
              <h2 className="text-sm font-semibold text-text">New Orders</h2>
              <span className={badgeClass("warning")}>{newItems.length}</span>
            </div>
            {newItems.length === 0 ? (
              <p className="text-sm text-faint">No new orders.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {newItems.map((item) => (
                  <KdsQueueCard
                    key={item.id}
                    item={{
                      id: item.id,
                      status: item.status,
                      quantity: item.quantity,
                      seatNumber: item.seatNumber,
                      modifiers: item.modifiers,
                      placedAt: item.placedAt.toISOString(),
                      menuItemName: item.menuItem.name,
                      orderId: item.orderId,
                      orderType: item.order.type,
                      tableLabel: item.order.table?.label ?? null,
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2">
              <ChefHat className="h-4 w-4 text-info" />
              <h2 className="text-sm font-semibold text-text">In Preparation</h2>
              <span className={badgeClass("info")}>{inPrepItems.length}</span>
            </div>
            {inPrepItems.length === 0 ? (
              <p className="text-sm text-faint">Nothing in the pan right now.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {inPrepItems.map((item) => (
                  <KdsQueueCard
                    key={item.id}
                    item={{
                      id: item.id,
                      status: item.status,
                      quantity: item.quantity,
                      seatNumber: item.seatNumber,
                      modifiers: item.modifiers,
                      placedAt: item.placedAt.toISOString(),
                      menuItemName: item.menuItem.name,
                      orderId: item.orderId,
                      orderType: item.order.type,
                      tableLabel: item.order.table?.label ?? null,
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">Kitchen Stock Hub</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {ingredients.map((ing) => {
                const qty = kitchenBalance.get(ing.id) ?? 0;
                const low = qty < ing.reorderLevel;
                return (
                  <div
                    key={ing.id}
                    className={`rounded-lg border p-3 ${low ? "border-danger/30 bg-danger-soft" : "border-border bg-surface-2"}`}
                  >
                    <p className="text-sm font-medium text-text">{ing.name}</p>
                    <p className={`text-lg font-semibold ${low ? "text-danger" : "text-muted"}`}>
                      {formatQty(qty)} <span className="text-xs font-normal">{ing.baseUnit}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">Recipe Card Manager</h2>
            <RecipeManager
              menuItems={menuItems.map((m) => ({
                id: m.id,
                name: m.name,
                category: m.category,
                price: m.price,
                version: m.currentRecipe?.version ?? null,
                lines: (m.currentRecipe?.ingredients ?? []).map((l) => ({
                  ingredientId: l.ingredientId,
                  ingredientName: l.ingredient.name,
                  baseUnit: l.ingredient.baseUnit,
                  quantity: l.quantity,
                })),
              }))}
              ingredients={ingredients.map((i) => ({ id: i.id, name: i.name, baseUnit: i.baseUnit }))}
            />
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">Add New Menu Item</h2>
            <RecipeForm ingredients={ingredients.map((i) => ({ id: i.id, name: i.name, baseUnit: i.baseUnit }))} />
          </section>
        </main>
      </AppShell>
    </div>
  );
}

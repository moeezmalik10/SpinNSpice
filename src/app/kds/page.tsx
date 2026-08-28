import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { KdsQueueCard } from "@/components/kds-queue-card";
import { RecipeForm } from "@/components/recipe-form";
import { RecipeManager } from "@/components/recipe-manager";
import { cardClass } from "@/lib/ui";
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
      <AppHeader title="Kitchen Display System" />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
        {lowStock.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            ⚠ Low kitchen stock: {lowStock.map((i) => i.name).join(", ")}
          </div>
        )}

        <section>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">
            New Orders <span className="font-normal text-neutral-400">({newItems.length})</span>
          </h2>
          {newItems.length === 0 ? (
            <p className="text-sm text-neutral-400">No new orders.</p>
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
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">
            In Preparation <span className="font-normal text-neutral-400">({inPrepItems.length})</span>
          </h2>
          {inPrepItems.length === 0 ? (
            <p className="text-sm text-neutral-400">Nothing in the pan right now.</p>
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
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Kitchen Stock Hub</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {ingredients.map((ing) => {
              const qty = kitchenBalance.get(ing.id) ?? 0;
              const low = qty < ing.reorderLevel;
              return (
                <div
                  key={ing.id}
                  className={`rounded-lg border p-3 ${low ? "border-red-300 bg-red-50" : "border-neutral-200 bg-neutral-50"}`}
                >
                  <p className="text-sm font-medium text-neutral-900">{ing.name}</p>
                  <p className={`text-lg font-semibold ${low ? "text-red-600" : "text-neutral-700"}`}>
                    {formatQty(qty)} <span className="text-xs font-normal">{ing.baseUnit}</span>
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Recipe Card Manager</h2>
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
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Add New Menu Item</h2>
          <RecipeForm ingredients={ingredients.map((i) => ({ id: i.id, name: i.name, baseUnit: i.baseUnit }))} />
        </section>
      </main>
    </div>
  );
}

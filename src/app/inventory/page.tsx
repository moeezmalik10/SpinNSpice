import { AlertTriangle, PackagePlus, ArrowRightLeft, Trash2, PlusCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { ActionForm } from "@/components/action-form";
import { inputClass, labelClass, cardClass, badgeClass } from "@/lib/ui";
import { formatCurrency, formatQty } from "@/lib/format";
import { INGREDIENT_CATEGORIES, BASE_UNITS, STOCK_LOCATIONS } from "@/lib/enums";
import {
  createIngredientAction,
  stockInAction,
  issueToKitchenAction,
  recordWasteAction,
} from "./actions";

export default async function InventoryPage() {
  const [ingredients, balanceRows, chefs, recentMovements] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.stockMovement.groupBy({
      by: ["ingredientId", "location"],
      _sum: { quantity: true },
    }),
    prisma.user.findMany({ where: { role: "CHEF", active: true }, orderBy: { name: "asc" } }),
    prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { ingredient: true, performedBy: true },
    }),
  ]);

  const balances = new Map<string, number>();
  for (const row of balanceRows) {
    balances.set(`${row.ingredientId}:${row.location}`, row._sum.quantity ?? 0);
  }
  const balanceOf = (ingredientId: string, location: string) =>
    balances.get(`${ingredientId}:${location}`) ?? 0;

  const lowStockCount = ingredients.filter((i) => balanceOf(i.id, "KITCHEN_BUFFER") < i.reorderLevel).length;

  return (
    <AppShell title="Inventory Management" subtitle={`${ingredients.length} ingredients tracked`}>
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
        {lowStockCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {lowStockCount} ingredient{lowStockCount === 1 ? "" : "s"} below kitchen reorder level.
          </div>
        )}

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-text">Ingredient Stock Levels</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold tracking-wide text-faint uppercase">
                  <th className="py-2 pr-4">Ingredient</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Main Store</th>
                  <th className="py-2 pr-4">Kitchen Buffer</th>
                  <th className="py-2 pr-4">Avg Cost / base unit</th>
                </tr>
              </thead>
              <tbody>
                {ingredients.map((ing) => {
                  const kitchenQty = balanceOf(ing.id, "KITCHEN_BUFFER");
                  const low = kitchenQty < ing.reorderLevel;
                  return (
                    <tr key={ing.id} className="border-b border-border/60">
                      <td className="py-2 pr-4 font-medium text-text">{ing.name}</td>
                      <td className="py-2 pr-4 text-muted">{ing.category}</td>
                      <td className="py-2 pr-4 text-muted">
                        {formatQty(balanceOf(ing.id, "MAIN_STORE"))} {ing.baseUnit}
                      </td>
                      <td className="py-2 pr-4">
                        {low ? (
                          <span className={badgeClass("danger")}>
                            {formatQty(kitchenQty)} {ing.baseUnit} low
                          </span>
                        ) : (
                          <span className="text-muted">
                            {formatQty(kitchenQty)} {ing.baseUnit}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-muted">{formatCurrency(ing.weightedAvgCost)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className={cardClass}>
            <div className="mb-4 flex items-center gap-2">
              <PackagePlus className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-text">Stock-In (Market Purchase)</h2>
            </div>
            <ActionForm action={stockInAction} submitLabel="Record purchase">
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Ingredient</label>
                  <select name="ingredientId" required className={inputClass}>
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.purchaseUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Qty purchased</label>
                    <input name="purchaseUnitQty" type="number" step="0.01" min="0.01" required className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Conversion factor</label>
                    <input
                      name="conversionFactorUsed"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="base units per purchase unit"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Cost per purchase unit</label>
                  <input name="costPerPurchaseUnit" type="number" step="0.01" min="0.01" required className={inputClass} />
                </div>
              </div>
            </ActionForm>
          </section>

          <section className={cardClass}>
            <div className="mb-4 flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-warning" />
              <h2 className="text-sm font-semibold text-text">
                Issue to Kitchen <span className="font-normal text-faint">(requires chef PIN)</span>
              </h2>
            </div>
            <ActionForm action={issueToKitchenAction} submitLabel="Issue stock">
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Ingredient</label>
                  <select name="ingredientId" required className={inputClass}>
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Quantity (base unit)</label>
                  <input name="quantity" type="number" step="0.01" min="0.01" required className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Confirming chef</label>
                  <select name="chefId" required className={inputClass}>
                    {chefs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Chef PIN</label>
                  <input name="chefPin" type="password" inputMode="numeric" required className={inputClass} />
                </div>
              </div>
            </ActionForm>
          </section>

          <section className={cardClass}>
            <div className="mb-4 flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-danger" />
              <h2 className="text-sm font-semibold text-text">Log Waste / Spoilage</h2>
            </div>
            <ActionForm action={recordWasteAction} submitLabel="Log waste">
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Ingredient</label>
                  <select name="ingredientId" required className={inputClass}>
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Location</label>
                    <select name="location" required className={inputClass}>
                      {STOCK_LOCATIONS.map((l) => (
                        <option key={l} value={l}>
                          {l.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Quantity</label>
                    <input name="quantity" type="number" step="0.01" min="0.01" required className={inputClass} />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Reason</label>
                  <input name="reason" type="text" required placeholder="e.g. expired, dropped" className={inputClass} />
                </div>
              </div>
            </ActionForm>
          </section>

          <section className={cardClass}>
            <div className="mb-4 flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-text">Add New Ingredient</h2>
            </div>
            <ActionForm action={createIngredientAction} submitLabel="Add ingredient">
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>Name</label>
                  <input name="name" type="text" required className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Category</label>
                    <select name="category" required className={inputClass}>
                      {INGREDIENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Base unit</label>
                    <select name="baseUnit" required className={inputClass}>
                      {BASE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Purchasing unit</label>
                    <input name="purchaseUnit" type="text" placeholder="Bag, Box, KG..." required className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Default conversion factor</label>
                    <input
                      name="defaultConversionFactor"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Kitchen reorder level (base units)</label>
                  <input name="reorderLevel" type="number" step="0.01" min="0" defaultValue={0} className={inputClass} />
                </div>
              </div>
            </ActionForm>
          </section>
        </div>

        <section className={cardClass}>
          <h2 className="mb-4 text-sm font-semibold text-text">Recent Stock Movements</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold tracking-wide text-faint uppercase">
                  <th className="py-2 pr-4">When</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Ingredient</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Qty</th>
                  <th className="py-2 pr-4">By</th>
                </tr>
              </thead>
              <tbody>
                {recentMovements.map((m) => (
                  <tr key={m.id} className="border-b border-border/60">
                    <td className="py-2 pr-4 text-faint">{m.createdAt.toLocaleString()}</td>
                    <td className="py-2 pr-4 text-muted">{m.type}</td>
                    <td className="py-2 pr-4 text-text">{m.ingredient.name}</td>
                    <td className="py-2 pr-4 text-muted">{m.location.replace("_", " ")}</td>
                    <td className={`py-2 pr-4 ${m.quantity < 0 ? "text-danger" : "text-success"}`}>
                      {m.quantity > 0 ? "+" : ""}
                      {formatQty(m.quantity)}
                    </td>
                    <td className="py-2 pr-4 text-faint">{m.performedBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </AppShell>
  );
}

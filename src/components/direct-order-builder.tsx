"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, ShoppingCart, Store, ShoppingBag } from "lucide-react";
import { createDirectOrderAction } from "@/app/pos/actions";
import { formatCurrency } from "@/lib/format";
import { inputClass, btnPrimary } from "@/lib/ui";

type MenuItem = { id: string; name: string; category: string; price: number };
type CartLine = { menuItemId: string; quantity: number };

export function DirectOrderBuilder({ menuItems }: { menuItems: MenuItem[] }) {
  const [orderType, setOrderType] = useState<"WALK_IN" | "TAKEAWAY">("WALK_IN");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const byId = new Map(menuItems.map((m) => [m.id, m]));
  const categories = useMemo(() => ["All", ...Array.from(new Set(menuItems.map((m) => m.category)))], [menuItems]);

  const visibleItems = menuItems.filter((m) => {
    const matchesCategory = activeCategory === "All" || m.category === activeCategory;
    const matchesQuery = m.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  });
  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, MenuItem[]>();
    for (const item of visibleItems) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return groups;
  }, [visibleItems]);

  function add(menuItemId: string) {
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === menuItemId);
      if (existing) return prev.map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: l.quantity + 1 } : l));
      return [...prev, { menuItemId, quantity: 1 }];
    });
  }

  function remove(menuItemId: string) {
    setCart((prev) =>
      prev
        .map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: l.quantity - 1 } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  const itemCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const total = cart.reduce((sum, l) => sum + (byId.get(l.menuItemId)?.price ?? 0) * l.quantity, 0);

  function submit() {
    if (cart.length === 0) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await createDirectOrderAction({ type: orderType, lines: cart });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.push(`/pos/${result.orderId}`);
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-lg border border-border bg-surface-2 p-1">
            {(
              [
                { type: "WALK_IN" as const, label: "Walk-in", icon: Store },
                { type: "TAKEAWAY" as const, label: "Takeaway", icon: ShoppingBag },
              ]
            ).map(({ type, label, icon: Icon }) => (
              <button
                key={type}
                onClick={() => setOrderType(type)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition ${
                  orderType === type ? "bg-accent text-black" : "text-muted hover:text-text"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search menu…"
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase transition ${
                activeCategory === cat
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface-2 text-muted hover:text-text"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {groupedByCategory.size === 0 ? (
          <p className="py-10 text-center text-sm text-faint">No items match “{query}”.</p>
        ) : (
          Array.from(groupedByCategory.entries()).map(([cat, items]) => (
            <div key={cat} className="mb-6">
              {activeCategory === "All" && (
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-faint uppercase">{cat}</h3>
              )}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {items.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => add(m.id)}
                    className="rounded-lg border border-border bg-surface p-3 text-left transition hover:border-accent/50 hover:bg-surface-2"
                  >
                    <p className="text-sm font-medium text-text">{m.name}</p>
                    <p className="text-xs text-faint">{formatCurrency(m.price)}</p>
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="h-fit rounded-xl border border-border bg-surface p-4 shadow-lg shadow-black/20 lg:sticky lg:top-6">
        <div className="mb-3 flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-text">Cart</h3>
          {itemCount > 0 && <span className="ml-auto text-xs text-faint">{itemCount} items</span>}
        </div>
        {cart.length === 0 ? (
          <p className="py-6 text-center text-sm text-faint">Tap items to add them.</p>
        ) : (
          <ul className="mb-3 space-y-2.5">
            {cart.map((l) => {
              const item = byId.get(l.menuItemId);
              if (!item) return null;
              return (
                <li key={l.menuItemId} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-text">{item.name}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => remove(l.menuItemId)}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-border-strong text-muted hover:bg-surface-2"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-4 text-center text-text tabular-nums">{l.quantity}</span>
                    <button
                      onClick={() => add(l.menuItemId)}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-border-strong text-muted hover:bg-surface-2"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <span className="w-16 text-right text-faint tabular-nums">
                      {formatCurrency(item.price * l.quantity)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mb-3 flex justify-between border-t border-border pt-3 font-semibold text-text">
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </div>
        {error && <p className="mb-2 text-sm text-danger">{error}</p>}
        <button onClick={submit} disabled={cart.length === 0 || pending} className={`${btnPrimary} w-full`}>
          {pending ? "Placing order…" : "Place order"}
        </button>
      </div>
    </div>
  );
}

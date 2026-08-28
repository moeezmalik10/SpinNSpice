"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDirectOrderAction } from "@/app/pos/actions";
import { formatCurrency } from "@/lib/format";
import { inputClass } from "@/lib/ui";

type MenuItem = { id: string; name: string; category: string; price: number };
type CartLine = { menuItemId: string; quantity: number };

export function DirectOrderBuilder({ menuItems }: { menuItems: MenuItem[] }) {
  const [orderType, setOrderType] = useState<"WALK_IN" | "TAKEAWAY">("WALK_IN");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const byId = new Map(menuItems.map((m) => [m.id, m]));
  const categories = Array.from(new Set(menuItems.map((m) => m.category)));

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
        <div className="mb-4 flex gap-2">
          {(["WALK_IN", "TAKEAWAY"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setOrderType(t)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                orderType === t ? "bg-orange-600 text-white" : "bg-neutral-100 text-neutral-600"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>

        {categories.map((cat) => (
          <div key={cat} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{cat}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {menuItems
                .filter((m) => m.category === cat)
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => add(m.id)}
                    className="rounded-lg border border-neutral-200 bg-white p-3 text-left hover:border-orange-400 hover:shadow-sm"
                  >
                    <p className="text-sm font-medium text-neutral-900">{m.name}</p>
                    <p className="text-xs text-neutral-500">{formatCurrency(m.price)}</p>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-neutral-900">Cart</h3>
        {cart.length === 0 ? (
          <p className="text-sm text-neutral-400">Tap items to add them.</p>
        ) : (
          <ul className="mb-3 space-y-2">
            {cart.map((l) => {
              const item = byId.get(l.menuItemId);
              if (!item) return null;
              return (
                <li key={l.menuItemId} className="flex items-center justify-between text-sm">
                  <span>
                    {l.quantity}x {item.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-500">{formatCurrency(item.price * l.quantity)}</span>
                    <button onClick={() => remove(l.menuItemId)} className="text-neutral-400 hover:text-red-600">
                      −
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mb-3 flex justify-between border-t border-neutral-200 pt-2 font-semibold text-neutral-900">
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </div>
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={submit}
          disabled={cart.length === 0 || pending}
          className={`${inputClass} bg-orange-600 py-2.5 text-center font-medium text-white hover:bg-orange-700 disabled:opacity-50`}
        >
          {pending ? "Placing order…" : "Place order"}
        </button>
      </div>
    </div>
  );
}

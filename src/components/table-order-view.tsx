"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionForm } from "./action-form";
import {
  startOrderAction,
  addItemToOrderAction,
  deleteOrderItemAction,
  markItemServedAction,
  requestBillAction,
} from "@/app/waiter/actions";
import { inputClass, labelClass, cardClass } from "@/lib/ui";
import { formatCurrency } from "@/lib/format";

type MenuItem = { id: string; name: string; category: string; price: number };
type OrderItem = {
  id: string;
  menuItemName: string;
  quantity: number;
  unitPrice: number;
  seatNumber: number | null;
  modifiers: string | null;
  status: string;
};
type ActiveOrder = { id: number; status: string; items: OrderItem[] };

const STATUS_BADGE: Record<string, string> = {
  NEW: "bg-neutral-100 text-neutral-600",
  IN_PREP: "bg-amber-100 text-amber-800",
  PREPARED: "bg-emerald-100 text-emerald-800",
  SERVED: "bg-blue-100 text-blue-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function TableOrderView({
  tableId,
  tableLabel,
  order,
  menuItems,
}: {
  tableId: string;
  tableLabel: string;
  order: ActiveOrder | null;
  menuItems: MenuItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function seatAndStart() {
    startTransition(async () => {
      try {
        const result = await startOrderAction(tableId);
        if (result.ok) router.refresh();
        else alert(result.error);
      } catch {
        alert("Something went wrong. Please try again.");
      }
    });
  }

  function withPending(action: (id: string) => Promise<{ ok: boolean; error?: string }>, id: string) {
    startTransition(async () => {
      try {
        const result = await action(id);
        if (!result.ok && result.error) alert(result.error);
      } catch {
        alert("Something went wrong. Please try again.");
      }
      router.refresh();
    });
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-lg font-medium text-neutral-700">Table {tableLabel} is vacant.</p>
        <button
          onClick={seatAndStart}
          disabled={pending}
          className="rounded-md bg-orange-600 px-6 py-2.5 font-medium text-white hover:bg-orange-700 disabled:opacity-50"
        >
          Seat table & start order
        </button>
      </div>
    );
  }

  const total = order.items
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  const categories = Array.from(new Set(menuItems.map((m) => m.category)));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className={cardClass}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900">Order #{order.id}</h2>
          <span className="text-xs font-medium uppercase text-neutral-500">{order.status.replace("_", " ")}</span>
        </div>

        {order.items.length === 0 ? (
          <p className="text-sm text-neutral-400">No items yet — add from the menu.</p>
        ) : (
          <ul className="mb-4 space-y-2">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between rounded-lg border border-neutral-100 p-2">
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    {item.quantity}x {item.menuItemName}
                    {item.seatNumber != null && (
                      <span className="ml-1 text-xs text-neutral-400">Seat {item.seatNumber}</span>
                    )}
                  </p>
                  {item.modifiers && <p className="text-xs text-neutral-500">{item.modifiers}</p>}
                  <span
                    className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[item.status]}`}
                  >
                    {item.status.replace("_", " ")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-neutral-600">{formatCurrency(item.unitPrice * item.quantity)}</span>
                  {item.status === "NEW" && (
                    <button
                      disabled={pending}
                      onClick={() => withPending(deleteOrderItemAction, item.id)}
                      className="text-xs text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  )}
                  {item.status === "PREPARED" && (
                    <button
                      disabled={pending}
                      onClick={() => withPending(markItemServedAction, item.id)}
                      className="rounded-md bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Served
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
          <span className="text-sm font-semibold text-neutral-900">Total: {formatCurrency(total)}</span>
          {order.status === "OPEN" && (
            <button
              disabled={pending}
              onClick={() => withPending(() => requestBillAction(order.id), "")}
              className="rounded-md border border-purple-300 px-3 py-1.5 text-sm font-medium text-purple-700 hover:bg-purple-50"
            >
              Request Bill
            </button>
          )}
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="mb-4 text-sm font-semibold text-neutral-900">Add Item</h2>
        <ActionForm action={addItemToOrderAction} submitLabel="Add to order">
          <input type="hidden" name="orderId" value={order.id} />
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Menu item</label>
              <select name="menuItemId" required className={inputClass}>
                {categories.map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {menuItems
                      .filter((m) => m.category === cat)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — {formatCurrency(m.price)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Quantity</label>
                <input name="quantity" type="number" min="1" defaultValue={1} required className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Seat #</label>
                <input name="seatNumber" type="number" min="1" className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Modifiers</label>
              <input name="modifiers" type="text" placeholder="Extra cheese, no onions..." className={inputClass} />
            </div>
          </div>
        </ActionForm>
      </section>
    </div>
  );
}

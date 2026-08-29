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
import { inputClass, labelClass, cardClass, badgeClass, btnPrimary, btnPurple, type BadgeTone } from "@/lib/ui";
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

const STATUS_TONE: Record<string, BadgeTone> = {
  NEW: "neutral",
  IN_PREP: "warning",
  PREPARED: "success",
  SERVED: "info",
  CANCELLED: "danger",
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
        <p className="text-lg font-medium text-text">Table {tableLabel} is vacant.</p>
        <button onClick={seatAndStart} disabled={pending} className={btnPrimary}>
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
          <h2 className="text-sm font-semibold text-text">Order #{order.id}</h2>
          <span className={badgeClass(STATUS_TONE[order.status] ?? "neutral")}>{order.status.replace("_", " ")}</span>
        </div>

        {order.items.length === 0 ? (
          <p className="text-sm text-faint">No items yet — add from the menu.</p>
        ) : (
          <ul className="mb-4 space-y-2">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between rounded-lg border border-border p-2">
                <div>
                  <p className="text-sm font-medium text-text">
                    {item.quantity}x {item.menuItemName}
                    {item.seatNumber != null && <span className="ml-1 text-xs text-faint">Seat {item.seatNumber}</span>}
                  </p>
                  {item.modifiers && <p className="text-xs text-muted">{item.modifiers}</p>}
                  <span className={`mt-1 ${badgeClass(STATUS_TONE[item.status] ?? "neutral")}`}>
                    {item.status.replace("_", " ")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted">{formatCurrency(item.unitPrice * item.quantity)}</span>
                  {item.status === "NEW" && (
                    <button
                      disabled={pending}
                      onClick={() => withPending(deleteOrderItemAction, item.id)}
                      className="text-xs text-danger hover:brightness-125"
                    >
                      Remove
                    </button>
                  )}
                  {item.status === "PREPARED" && (
                    <button
                      disabled={pending}
                      onClick={() => withPending(markItemServedAction, item.id)}
                      className="rounded-md bg-info px-2 py-1 text-xs font-medium text-black hover:brightness-110"
                    >
                      Served
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm font-semibold text-text">Total: {formatCurrency(total)}</span>
          {order.status === "OPEN" && (
            <button
              disabled={pending}
              onClick={() => withPending(() => requestBillAction(order.id), "")}
              className={`${btnPurple} px-3 py-1.5 text-sm`}
            >
              Request Bill
            </button>
          )}
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="mb-4 text-sm font-semibold text-text">Add Item</h2>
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

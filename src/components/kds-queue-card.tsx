"use client";

import { useTransition } from "react";
import { OrderTimer } from "./order-timer";
import { startPrepAction, markPreparedAction } from "@/app/kds/actions";

type QueueItem = {
  id: string;
  status: string;
  quantity: number;
  seatNumber: number | null;
  modifiers: string | null;
  placedAt: string;
  menuItemName: string;
  orderId: number;
  orderType: string;
  tableLabel: string | null;
};

export function KdsQueueCard({ item }: { item: QueueItem }) {
  const [pending, startTransition] = useTransition();

  function act(action: (id: string) => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      try {
        const result = await action(item.id);
        if (!result.ok && result.error) alert(result.error);
      } catch {
        alert("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
            #{item.orderId} · {item.tableLabel ?? item.orderType}
            {item.seatNumber != null ? ` · Seat ${item.seatNumber}` : ""}
          </p>
          <p className="font-semibold text-neutral-900">
            {item.quantity}x {item.menuItemName}
          </p>
          {item.modifiers && <p className="text-sm text-neutral-500">{item.modifiers}</p>}
        </div>
        <OrderTimer since={item.placedAt} />
      </div>

      {item.status === "NEW" && (
        <button
          disabled={pending}
          onClick={() => act(startPrepAction)}
          className="w-full rounded-md bg-amber-500 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
        >
          Start Prep
        </button>
      )}
      {item.status === "IN_PREP" && (
        <button
          disabled={pending}
          onClick={() => act(markPreparedAction)}
          className="w-full rounded-md bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Mark Prepared
        </button>
      )}
    </div>
  );
}

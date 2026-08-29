"use client";

import { useTransition } from "react";
import { OrderTimer } from "./order-timer";
import { startPrepAction, markPreparedAction } from "@/app/kds/actions";
import { btnWarning, btnSuccess } from "@/lib/ui";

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
    <div className="rounded-lg border border-border bg-surface p-4 shadow-lg shadow-black/10">
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-faint uppercase">
            #{item.orderId} · {item.tableLabel ?? item.orderType.replace("_", " ")}
            {item.seatNumber != null ? ` · Seat ${item.seatNumber}` : ""}
          </p>
          <p className="font-semibold text-text">
            {item.quantity}x {item.menuItemName}
          </p>
          {item.modifiers && <p className="text-sm text-muted">{item.modifiers}</p>}
        </div>
        <OrderTimer since={item.placedAt} />
      </div>

      {item.status === "NEW" && (
        <button disabled={pending} onClick={() => act(startPrepAction)} className={`${btnWarning} w-full`}>
          Start Prep
        </button>
      )}
      {item.status === "IN_PREP" && (
        <button disabled={pending} onClick={() => act(markPreparedAction)} className={`${btnSuccess} w-full`}>
          Mark Prepared
        </button>
      )}
    </div>
  );
}

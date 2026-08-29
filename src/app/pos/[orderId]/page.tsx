import { notFound } from "next/navigation";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { ActionForm } from "@/components/action-form";
import { cardClass, inputClass, labelClass, btnSecondary } from "@/lib/ui";
import { formatCurrency } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/enums";
import { checkoutAction } from "../actions";

export default async function PosOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const id = Number(orderId);
  if (!Number.isInteger(id)) notFound();

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: { include: { menuItem: true } }, table: true },
  });
  if (!order) notFound();

  const total = order.items
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <AppShell title={`Order #${order.id}`} subtitle={order.table ? `Table ${order.table.label}` : order.type.replace("_", " ")}>
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-6">
        <section className={cardClass}>
          <p className="mb-1 text-xs font-medium tracking-wide text-faint uppercase">
            {order.table ? `Table ${order.table.label}` : order.type.replace("_", " ")}
          </p>
          <ul className="divide-y divide-border">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-text">
                  {i.quantity}x {i.menuItem.name}
                  {i.modifiers && <span className="text-faint"> ({i.modifiers})</span>}
                </span>
                <span className="text-muted">{formatCurrency(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="font-semibold text-text">Total</span>
            <span className="text-lg font-bold text-accent">{formatCurrency(total)}</span>
          </div>
        </section>

        {order.status === "PAID" ? (
          <Link href={`/pos/${order.id}/receipt`} className={`${btnSecondary} w-full gap-2`}>
            <Receipt className="h-4 w-4" />
            View / print receipt
          </Link>
        ) : (
          <section className={cardClass}>
            <h2 className="mb-4 text-sm font-semibold text-text">Checkout</h2>
            <ActionForm action={checkoutAction} submitLabel="Complete payment & print receipt">
              <input type="hidden" name="orderId" value={order.id} />
              <div>
                <label className={labelClass}>Payment method</label>
                <select name="paymentMethod" required className={inputClass}>
                  {PAYMENT_METHODS.map((p) => (
                    <option key={p} value={p}>
                      {p.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
            </ActionForm>
          </section>
        )}
      </main>
    </AppShell>
  );
}

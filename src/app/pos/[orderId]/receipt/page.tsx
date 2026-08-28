import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/format";
import { PrintButton } from "@/components/print-button";

export default async function ReceiptPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const id = Number(orderId);
  if (!Number.isInteger(id)) notFound();

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: { include: { menuItem: true } }, table: true, createdBy: true },
  });
  if (!order) notFound();

  const total = order.items
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <div className="min-h-screen bg-neutral-100 py-8 print:bg-white print:py-0">
      <div className="mx-auto w-[80mm] bg-white p-4 font-mono text-xs text-neutral-900 shadow print:w-full print:shadow-none">
        <div className="mb-3 text-center">
          <p className="text-sm font-bold">SPIN N SPICE</p>
          <p>Order Receipt</p>
        </div>
        <div className="mb-2 border-t border-dashed border-neutral-400 pt-2">
          <p>Order #{order.id}</p>
          <p>{order.table ? `Table ${order.table.label}` : order.type}</p>
          <p>{(order.closedAt ?? order.createdAt).toLocaleString()}</p>
          <p>Served by: {order.createdBy.name}</p>
        </div>
        <div className="border-t border-dashed border-neutral-400 py-2">
          {order.items
            .filter((i) => i.status !== "CANCELLED")
            .map((i) => (
              <div key={i.id} className="mb-1 flex justify-between">
                <span>
                  {i.quantity}x {i.menuItem.name}
                </span>
                <span>{formatCurrency(i.unitPrice * i.quantity)}</span>
              </div>
            ))}
        </div>
        <div className="border-t border-dashed border-neutral-400 pt-2">
          <div className="flex justify-between font-bold">
            <span>TOTAL</span>
            <span>{formatCurrency(total)}</span>
          </div>
          <div className="flex justify-between text-neutral-500">
            <span>Payment</span>
            <span>{order.paymentMethod?.replace("_", " ") ?? "—"}</span>
          </div>
        </div>
        <p className="mt-4 text-center text-neutral-500">Thank you for dining with us!</p>
      </div>

      <div className="mx-auto mt-4 w-[80mm] print:hidden">
        <PrintButton />
      </div>
    </div>
  );
}

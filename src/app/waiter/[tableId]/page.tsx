import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { AutoRefresh } from "@/components/auto-refresh";
import { TableOrderView } from "@/components/table-order-view";

export default async function TableOrderPage({ params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = await params;

  const [table, menuItems] = await Promise.all([
    prisma.diningTable.findUnique({ where: { id: tableId } }),
    prisma.menuItem.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!table) notFound();

  const order = await prisma.order.findFirst({
    where: { tableId, status: { in: ["OPEN", "BILL_REQUESTED"] } },
    include: { items: { include: { menuItem: true }, orderBy: { placedAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <AutoRefresh intervalMs={4000} />
      <AppShell title={`Table ${table.label}`} subtitle={`${table.seats} seats`}>
        <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <TableOrderView
            tableId={table.id}
            tableLabel={table.label}
            order={
              order
                ? {
                    id: order.id,
                    status: order.status,
                    items: order.items.map((i) => ({
                      id: i.id,
                      menuItemName: i.menuItem.name,
                      quantity: i.quantity,
                      unitPrice: i.unitPrice,
                      seatNumber: i.seatNumber,
                      modifiers: i.modifiers,
                      status: i.status,
                    })),
                  }
                : null
            }
            menuItems={menuItems.map((m) => ({ id: m.id, name: m.name, category: m.category, price: m.price }))}
          />
        </main>
      </AppShell>
    </div>
  );
}

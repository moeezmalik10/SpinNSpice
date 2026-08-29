import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { DirectOrderBuilder } from "@/components/direct-order-builder";

export default async function NewPosOrderPage() {
  const menuItems = await prisma.menuItem.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });

  return (
    <AppShell title="New Order" subtitle="Build a walk-in or takeaway ticket">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <DirectOrderBuilder
          menuItems={menuItems.map((m) => ({ id: m.id, name: m.name, category: m.category, price: m.price }))}
        />
      </main>
    </AppShell>
  );
}

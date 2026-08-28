import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/app-header";
import { DirectOrderBuilder } from "@/components/direct-order-builder";

export default async function NewPosOrderPage() {
  const menuItems = await prisma.menuItem.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });

  return (
    <div>
      <AppHeader title="New Order" />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <DirectOrderBuilder
          menuItems={menuItems.map((m) => ({ id: m.id, name: m.name, category: m.category, price: m.price }))}
        />
      </main>
    </div>
  );
}

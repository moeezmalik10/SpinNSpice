"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { movementValueSum } from "@/lib/stock";

export type ActionResult = { ok: true } | { ok: false; error: string };

function dayRange(businessDate: string): { from: Date; to: Date } {
  const from = new Date(`${businessDate}T00:00:00`);
  const to = new Date(`${businessDate}T23:59:59.999`);
  return { from, to };
}

export async function closeShiftAction(businessDate: string): Promise<ActionResult> {
  const session = await requireRole("MANAGER");

  const existing = await prisma.eodReport.findUnique({ where: { businessDate } });
  if (existing) return { ok: false, error: `Shift for ${businessDate} was already closed.` };

  const { from, to } = dayRange(businessDate);

  const paidOrders = await prisma.order.findMany({
    where: { status: "PAID", closedAt: { gte: from, lte: to } },
    include: { items: { include: { menuItem: true } } },
  });

  let totalCashSales = 0;
  let totalCardSales = 0;
  let totalDigitalWalletSales = 0;
  const perItem = new Map<string, { name: string; qty: number; revenue: number; foodCost: number }>();

  for (const order of paidOrders) {
    const orderTotal = order.items
      .filter((i) => i.status !== "CANCELLED")
      .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

    if (order.paymentMethod === "CASH") totalCashSales += orderTotal;
    else if (order.paymentMethod === "CARD") totalCardSales += orderTotal;
    else if (order.paymentMethod === "DIGITAL_WALLET") totalDigitalWalletSales += orderTotal;

    for (const item of order.items) {
      if (item.status === "CANCELLED") continue;
      const key = item.menuItemId;
      const entry = perItem.get(key) ?? { name: item.menuItem.name, qty: 0, revenue: 0, foodCost: 0 };
      entry.qty += item.quantity;
      entry.revenue += item.unitPrice * item.quantity;
      entry.foodCost += (item.unitFoodCost ?? 0) * item.quantity;
      perItem.set(key, entry);
    }
  }

  const [totalStockIssuedValue, totalStockConsumedValue, totalWasteValue] = await Promise.all([
    movementValueSum(prisma, { type: "TRANSFER", location: "KITCHEN_BUFFER", from, to }),
    movementValueSum(prisma, { type: "CONSUME", location: "KITCHEN_BUFFER", from, to }),
    movementValueSum(prisma, { type: "WASTE", from, to }),
  ]);

  // Matches the SRS formula exactly: Actual Profit = Gross Sales Revenue - Cumulative Recipe Food Costs.
  // Waste is tracked and reported separately (see totalWasteValue below), not subtracted from profit here,
  // so this stays consistent with the dashboard's live "Today's Profit" figure.
  const grossSales = totalCashSales + totalCardSales + totalDigitalWalletSales;
  const netProfit = grossSales - totalStockConsumedValue;

  await prisma.eodReport.create({
    data: {
      businessDate,
      closedById: session.userId,
      totalCashSales,
      totalCardSales,
      totalDigitalWalletSales,
      totalStockIssuedValue,
      totalStockConsumedValue,
      totalWasteValue,
      netProfit,
      detailsJson: JSON.stringify(Array.from(perItem.values())),
    },
  });

  revalidatePath("/dashboard");
  return { ok: true };
}

"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function startOrderAction(tableId: string): Promise<{ ok: true; orderId: number } | { ok: false; error: string }> {
  const session = await requireRole("WAITER", "MANAGER");
  const table = await prisma.diningTable.findUnique({ where: { id: tableId } });
  if (!table) return { ok: false, error: "Table not found." };

  const existing = await prisma.order.findFirst({
    where: { tableId, status: { in: ["OPEN", "BILL_REQUESTED"] } },
  });
  if (existing) return { ok: true, orderId: existing.id };

  const order = await prisma.order.create({
    data: { type: "DINE_IN", tableId, createdById: session.userId },
  });
  await prisma.diningTable.update({ where: { id: tableId }, data: { status: "SEATED" } });

  revalidatePath("/waiter");
  return { ok: true, orderId: order.id };
}

const addItemSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  menuItemId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).default(1),
  seatNumber: z.coerce.number().int().positive().optional(),
  modifiers: z.string().optional(),
});

export async function addItemToOrderAction(formData: FormData): Promise<ActionResult> {
  await requireRole("WAITER", "CASHIER", "MANAGER");
  const raw = Object.fromEntries(formData);
  const parsed = addItemSchema.safeParse({
    ...raw,
    seatNumber: raw.seatNumber ? raw.seatNumber : undefined,
    modifiers: raw.modifiers ? raw.modifiers : undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const [order, menuItem] = await Promise.all([
    prisma.order.findUnique({ where: { id: parsed.data.orderId } }),
    prisma.menuItem.findUnique({ where: { id: parsed.data.menuItemId } }),
  ]);
  if (!order || order.status === "PAID" || order.status === "CANCELLED") {
    return { ok: false, error: "Order is not open." };
  }
  if (!menuItem) return { ok: false, error: "Menu item not found." };

  await prisma.orderItem.create({
    data: {
      orderId: order.id,
      menuItemId: menuItem.id,
      recipeId: menuItem.currentRecipeId,
      quantity: parsed.data.quantity,
      unitPrice: menuItem.price,
      seatNumber: parsed.data.seatNumber,
      modifiers: parsed.data.modifiers,
    },
  });

  if (order.tableId) {
    await prisma.diningTable.update({
      where: { id: order.tableId },
      data: { status: "ORDERING" },
    });
  }

  revalidatePath(`/waiter/${order.tableId}`);
  revalidatePath("/waiter");
  revalidatePath("/kds");
  revalidatePath("/pos");
  return { ok: true };
}

export async function deleteOrderItemAction(orderItemId: string): Promise<ActionResult> {
  const session = await requireRole("WAITER", "CASHIER", "MANAGER");
  const item = await prisma.orderItem.findUnique({ where: { id: orderItemId }, include: { order: true } });
  if (!item) return { ok: false, error: "Item not found." };
  if (item.status !== "NEW") {
    return { ok: false, error: "Item is already in preparation and can no longer be modified." };
  }

  await prisma.orderItem.delete({ where: { id: orderItemId } });
  await logAudit(prisma, {
    actorId: session.userId,
    action: "ORDER_ITEM_DELETED",
    entityType: "OrderItem",
    entityId: orderItemId,
    details: `order #${item.orderId}`,
  });

  revalidatePath(`/waiter/${item.order.tableId}`);
  revalidatePath("/waiter");
  revalidatePath("/kds");
  return { ok: true };
}

export async function markItemServedAction(orderItemId: string): Promise<ActionResult> {
  await requireRole("WAITER", "CASHIER", "MANAGER");
  const item = await prisma.orderItem.findUnique({ where: { id: orderItemId }, include: { order: true } });
  if (!item) return { ok: false, error: "Item not found." };
  if (item.status !== "PREPARED") return { ok: false, error: "Item is not ready to serve yet." };

  await prisma.orderItem.update({ where: { id: orderItemId }, data: { status: "SERVED", servedAt: new Date() } });
  revalidatePath(`/waiter/${item.order.tableId}`);
  revalidatePath("/waiter");
  return { ok: true };
}

export async function requestBillAction(orderId: number): Promise<ActionResult> {
  await requireRole("WAITER", "MANAGER");
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "Order not found." };

  await prisma.order.update({ where: { id: orderId }, data: { status: "BILL_REQUESTED" } });
  if (order.tableId) {
    await prisma.diningTable.update({ where: { id: order.tableId }, data: { status: "BILL_REQUESTED" } });
  }

  revalidatePath(`/waiter/${order.tableId}`);
  revalidatePath("/waiter");
  revalidatePath("/pos");
  return { ok: true };
}

"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { PAYMENT_METHODS } from "@/lib/enums";

export type ActionResult = { ok: true } | { ok: false; error: string };

const lineSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1),
  modifiers: z.string().optional(),
});

const createOrderSchema = z.object({
  type: z.enum(["WALK_IN", "TAKEAWAY"]),
  lines: z.array(lineSchema).min(1),
});

export async function createDirectOrderAction(
  input: unknown
): Promise<{ ok: true; orderId: number } | { ok: false; error: string }> {
  const session = await requireRole("CASHIER", "MANAGER");
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: parsed.data.lines.map((l) => l.menuItemId) } },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const order = await prisma.order.create({
    data: {
      type: parsed.data.type,
      createdById: session.userId,
      items: {
        create: parsed.data.lines.map((l) => {
          const menuItem = byId.get(l.menuItemId);
          if (!menuItem) throw new Error(`Unknown menu item ${l.menuItemId}`);
          return {
            menuItemId: menuItem.id,
            recipeId: menuItem.currentRecipeId,
            quantity: l.quantity,
            unitPrice: menuItem.price,
            modifiers: l.modifiers,
          };
        }),
      },
    },
  });

  revalidatePath("/pos");
  revalidatePath("/kds");
  return { ok: true, orderId: order.id };
}

const checkoutSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  paymentMethod: z.enum(PAYMENT_METHODS),
});

export async function checkoutAction(formData: FormData): Promise<ActionResult> {
  await requireRole("CASHIER", "MANAGER");
  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const order = await prisma.order.findUnique({ where: { id: parsed.data.orderId } });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "PAID") return { ok: false, error: "Order already paid." };
  if (order.status === "CANCELLED") return { ok: false, error: "Order was cancelled." };

  await prisma.order.update({
    where: { id: order.id },
    data: { status: "PAID", paymentMethod: parsed.data.paymentMethod, closedAt: new Date() },
  });
  if (order.tableId) {
    await prisma.diningTable.update({ where: { id: order.tableId }, data: { status: "VACANT" } });
  }

  revalidatePath("/pos");
  revalidatePath("/waiter");
  redirect(`/pos/${order.id}/receipt`);
}

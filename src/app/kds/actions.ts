"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { consumeForOrderItem } from "@/lib/stock";
import { logAudit } from "@/lib/audit";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function startPrepAction(orderItemId: string): Promise<ActionResult> {
  await requireRole("CHEF", "MANAGER");
  const item = await prisma.orderItem.findUnique({ where: { id: orderItemId } });
  if (!item) return { ok: false, error: "Order item not found." };
  if (item.status !== "NEW") return { ok: false, error: `Cannot start prep from status ${item.status}.` };

  await prisma.orderItem.update({
    where: { id: orderItemId },
    data: { status: "IN_PREP", prepStartedAt: new Date() },
  });

  revalidatePath("/kds");
  revalidatePath("/waiter");
  return { ok: true };
}

/**
 * Marks an item Prepared and auto-depletes the kitchen buffer per its
 * pinned recipe. Depletion is idempotent (see consumeForOrderItem), so a
 * retried/duplicate call never double-deducts stock.
 */
export async function markPreparedAction(orderItemId: string): Promise<ActionResult> {
  const session = await requireRole("CHEF", "MANAGER");
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } },
  });
  if (!item) return { ok: false, error: "Order item not found." };
  if (item.status !== "IN_PREP" && item.status !== "NEW") {
    return { ok: false, error: `Cannot mark prepared from status ${item.status}.` };
  }

  let unitFoodCost = 0;
  if (item.recipe) {
    for (const line of item.recipe.ingredients) {
      const qtyNeeded = line.quantity * item.quantity;
      await consumeForOrderItem(prisma, {
        orderItemId: item.id,
        ingredientId: line.ingredientId,
        quantity: qtyNeeded,
        performedById: session.userId,
      });
      unitFoodCost += line.quantity * line.ingredient.weightedAvgCost;
    }
  }

  await prisma.orderItem.update({
    where: { id: orderItemId },
    data: { status: "PREPARED", preparedAt: new Date(), unitFoodCost },
  });

  revalidatePath("/kds");
  revalidatePath("/waiter");
  revalidatePath("/pos");
  return { ok: true };
}

const recipeLineSchema = z.object({ ingredientId: z.string().min(1), quantity: z.coerce.number().positive() });

const menuItemSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  price: z.coerce.number().positive(),
  lines: z.array(recipeLineSchema).min(1),
});

/** Creates a new menu item with its initial (version 1) recipe card. */
export async function createMenuItemAction(input: unknown): Promise<ActionResult> {
  const session = await requireRole("CHEF", "MANAGER");
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const menuItem = await prisma.menuItem.create({
    data: { name: parsed.data.name, category: parsed.data.category, price: parsed.data.price },
  });
  const recipe = await prisma.recipe.create({
    data: { menuItemId: menuItem.id, version: 1, ingredients: { create: parsed.data.lines } },
  });
  await prisma.menuItem.update({ where: { id: menuItem.id }, data: { currentRecipeId: recipe.id } });

  await logAudit(prisma, {
    actorId: session.userId,
    action: "MENU_ITEM_CREATED",
    entityType: "MenuItem",
    entityId: menuItem.id,
    details: parsed.data.name,
  });

  revalidatePath("/kds");
  revalidatePath("/waiter");
  revalidatePath("/pos");
  return { ok: true };
}

/** Edits create a NEW recipe version rather than mutating the old one, so past orders keep their cost snapshot. */
export async function updateRecipeAction(menuItemId: string, input: unknown): Promise<ActionResult> {
  const session = await requireRole("CHEF", "MANAGER");
  const parsed = z.array(recipeLineSchema).min(1).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const menuItem = await prisma.menuItem.findUnique({ where: { id: menuItemId } });
  if (!menuItem) return { ok: false, error: "Menu item not found." };

  const latest = await prisma.recipe.findFirst({
    where: { menuItemId },
    orderBy: { version: "desc" },
  });
  const nextVersion = (latest?.version ?? 0) + 1;

  const recipe = await prisma.recipe.create({
    data: { menuItemId, version: nextVersion, ingredients: { create: parsed.data } },
  });
  await prisma.menuItem.update({ where: { id: menuItemId }, data: { currentRecipeId: recipe.id } });

  await logAudit(prisma, {
    actorId: session.userId,
    action: "RECIPE_UPDATED",
    entityType: "MenuItem",
    entityId: menuItemId,
    details: `new version v${nextVersion}`,
  });

  revalidatePath("/kds");
  return { ok: true };
}

"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole, verifyPin } from "@/lib/auth";
import { stockIn, transferToKitchen, recordWaste } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { INGREDIENT_CATEGORIES, BASE_UNITS, STOCK_LOCATIONS } from "@/lib/enums";

export type ActionResult = { ok: true } | { ok: false; error: string };

const createIngredientSchema = z.object({
  name: z.string().min(1),
  category: z.enum(INGREDIENT_CATEGORIES),
  purchaseUnit: z.string().min(1),
  baseUnit: z.enum(BASE_UNITS),
  defaultConversionFactor: z.coerce.number().positive(),
  reorderLevel: z.coerce.number().min(0).default(0),
});

export async function createIngredientAction(formData: FormData): Promise<ActionResult> {
  const session = await requireRole("STOREKEEPER", "MANAGER");
  const parsed = createIngredientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const ingredient = await prisma.ingredient.create({ data: parsed.data });
  await logAudit(prisma, {
    actorId: session.userId,
    action: "INGREDIENT_CREATED",
    entityType: "Ingredient",
    entityId: ingredient.id,
    details: `${ingredient.name} (${ingredient.purchaseUnit} -> ${ingredient.defaultConversionFactor} ${ingredient.baseUnit})`,
  });

  revalidatePath("/inventory");
  return { ok: true };
}

const stockInSchema = z.object({
  ingredientId: z.string().min(1),
  purchaseUnitQty: z.coerce.number().positive(),
  conversionFactorUsed: z.coerce.number().positive(),
  costPerPurchaseUnit: z.coerce.number().positive(),
});

export async function stockInAction(formData: FormData): Promise<ActionResult> {
  const session = await requireRole("STOREKEEPER", "MANAGER");
  const parsed = stockInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await stockIn(prisma, { ...parsed.data, performedById: session.userId });
  revalidatePath("/inventory");
  return { ok: true };
}

const issueSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.coerce.number().positive(),
  chefId: z.string().min(1),
  chefPin: z.string().min(4),
});

export async function issueToKitchenAction(formData: FormData): Promise<ActionResult> {
  const session = await requireRole("STOREKEEPER", "MANAGER");
  const parsed = issueSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const chef = await prisma.user.findUnique({ where: { id: parsed.data.chefId } });
  if (!chef || chef.role !== "CHEF" || !chef.active) {
    return { ok: false, error: "Select a valid, active chef to confirm this issuance." };
  }
  const pinOk = await verifyPin(parsed.data.chefPin, chef.pinHash);
  if (!pinOk) return { ok: false, error: "Incorrect chef PIN." };

  try {
    await transferToKitchen(prisma, {
      ingredientId: parsed.data.ingredientId,
      quantity: parsed.data.quantity,
      performedById: session.userId,
      approvedById: chef.id,
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Transfer failed." };
  }

  await logAudit(prisma, {
    actorId: session.userId,
    action: "STOCK_ISSUED_TO_KITCHEN",
    entityType: "Ingredient",
    entityId: parsed.data.ingredientId,
    details: `qty=${parsed.data.quantity}, approvedBy=${chef.name}`,
  });

  revalidatePath("/inventory");
  return { ok: true };
}

const wasteSchema = z.object({
  ingredientId: z.string().min(1),
  location: z.enum(STOCK_LOCATIONS),
  quantity: z.coerce.number().positive(),
  reason: z.string().min(1),
});

export async function recordWasteAction(formData: FormData): Promise<ActionResult> {
  const session = await requireRole("STOREKEEPER", "MANAGER", "CHEF");
  const parsed = wasteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await recordWaste(prisma, { ...parsed.data, performedById: session.userId });
  await logAudit(prisma, {
    actorId: session.userId,
    action: "STOCK_WASTE_RECORDED",
    entityType: "Ingredient",
    entityId: parsed.data.ingredientId,
    details: `qty=${parsed.data.quantity} @ ${parsed.data.location}: ${parsed.data.reason}`,
  });

  revalidatePath("/inventory");
  return { ok: true };
}

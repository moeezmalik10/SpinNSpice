// Core inventory ledger operations. Every stock change in the system funnels
// through one of these functions so the StockMovement table stays the single
// source of truth for balances, costing, and the audit/EOD reports.
//
// No "server-only" pragma here deliberately: this module is also imported by
// prisma/seed.ts, which runs outside the Next.js server via tsx.

import type { PrismaClient } from "@prisma/client";
import type { StockLocation } from "./enums";

export async function getBalance(
  db: PrismaClient,
  ingredientId: string,
  location: StockLocation
): Promise<number> {
  const result = await db.stockMovement.aggregate({
    where: { ingredientId, location },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

/**
 * Records a purchase into MAIN_STORE and recalculates the ingredient's
 * weighted average cost (per base unit) against the pre-existing MAIN_STORE
 * balance. The conversion factor is captured on the movement itself, not
 * just read off the ingredient, so a later change in pack size doesn't
 * rewrite history.
 */
export async function stockIn(
  db: PrismaClient,
  params: {
    ingredientId: string;
    purchaseUnitQty: number;
    conversionFactorUsed: number;
    costPerPurchaseUnit: number;
    performedById: string;
    note?: string;
  }
) {
  const { ingredientId, purchaseUnitQty, conversionFactorUsed, costPerPurchaseUnit, performedById, note } =
    params;
  if (purchaseUnitQty <= 0 || conversionFactorUsed <= 0) {
    throw new Error("purchaseUnitQty and conversionFactorUsed must be positive");
  }

  const baseQty = purchaseUnitQty * conversionFactorUsed;
  const unitCostAtTime = costPerPurchaseUnit / conversionFactorUsed;

  return db.$transaction(async (tx) => {
    const ingredient = await tx.ingredient.findUniqueOrThrow({ where: { id: ingredientId } });
    const existingQty = await getBalance(tx as PrismaClient, ingredientId, "MAIN_STORE");

    const newWeightedAvgCost =
      existingQty <= 0
        ? unitCostAtTime
        : (existingQty * ingredient.weightedAvgCost + baseQty * unitCostAtTime) / (existingQty + baseQty);

    await tx.ingredient.update({
      where: { id: ingredientId },
      data: { weightedAvgCost: newWeightedAvgCost },
    });

    return tx.stockMovement.create({
      data: {
        ingredientId,
        type: "STOCK_IN",
        location: "MAIN_STORE",
        quantity: baseQty,
        unitCostAtTime,
        purchaseUnitQty,
        conversionFactorUsed,
        performedById,
        note,
      },
    });
  });
}

/** Moves stock MAIN_STORE -> KITCHEN_BUFFER as a linked pair of movements. Requires chef sign-off. */
export async function transferToKitchen(
  db: PrismaClient,
  params: { ingredientId: string; quantity: number; performedById: string; approvedById: string }
) {
  const { ingredientId, quantity, performedById, approvedById } = params;
  if (quantity <= 0) throw new Error("quantity must be positive");

  return db.$transaction(async (tx) => {
    const ingredient = await tx.ingredient.findUniqueOrThrow({ where: { id: ingredientId } });
    const mainBalance = await getBalance(tx as PrismaClient, ingredientId, "MAIN_STORE");
    if (mainBalance < quantity) {
      throw new Error(`Insufficient main store stock: have ${mainBalance}, need ${quantity}`);
    }

    const transferId = crypto.randomUUID();
    const cost = ingredient.weightedAvgCost;

    await tx.stockMovement.create({
      data: {
        ingredientId,
        type: "TRANSFER",
        location: "MAIN_STORE",
        quantity: -quantity,
        unitCostAtTime: cost,
        transferId,
        performedById,
        approvedById,
      },
    });
    return tx.stockMovement.create({
      data: {
        ingredientId,
        type: "TRANSFER",
        location: "KITCHEN_BUFFER",
        quantity,
        unitCostAtTime: cost,
        transferId,
        performedById,
        approvedById,
      },
    });
  });
}

/**
 * Deducts one recipe ingredient line from KITCHEN_BUFFER for a prepared
 * order item. Idempotent: relies on the (orderItemId, ingredientId) unique
 * constraint — a second call for the same pair is swallowed as a no-op so
 * marking "Prepared" twice never double-deducts.
 */
export async function consumeForOrderItem(
  db: PrismaClient,
  params: { orderItemId: string; ingredientId: string; quantity: number; performedById: string }
): Promise<{ created: boolean }> {
  const { orderItemId, ingredientId, quantity, performedById } = params;
  const ingredient = await db.ingredient.findUniqueOrThrow({ where: { id: ingredientId } });

  try {
    await db.stockMovement.create({
      data: {
        ingredientId,
        type: "CONSUME",
        location: "KITCHEN_BUFFER",
        quantity: -quantity,
        unitCostAtTime: ingredient.weightedAvgCost,
        orderItemId,
        performedById,
      },
    });
    return { created: true };
  } catch (err: unknown) {
    // P2002 = unique constraint violation -> already consumed for this order item
    if (typeof err === "object" && err !== null && "code" in err && err.code === "P2002") {
      return { created: false };
    }
    throw err;
  }
}

export async function recordWaste(
  db: PrismaClient,
  params: {
    ingredientId: string;
    location: StockLocation;
    quantity: number;
    reason: string;
    performedById: string;
  }
) {
  const { ingredientId, location, quantity, reason, performedById } = params;
  if (quantity <= 0) throw new Error("quantity must be positive");
  const ingredient = await db.ingredient.findUniqueOrThrow({ where: { id: ingredientId } });

  return db.stockMovement.create({
    data: {
      ingredientId,
      type: "WASTE",
      location,
      quantity: -quantity,
      unitCostAtTime: ingredient.weightedAvgCost,
      reason,
      performedById,
    },
  });
}

/** Total value (quantity x unitCostAtTime) of movements matching a type/location within a date range. */
export async function movementValueSum(
  db: PrismaClient,
  params: { type: string; location?: StockLocation; from: Date; to: Date }
): Promise<number> {
  const movements = await db.stockMovement.findMany({
    where: {
      type: params.type,
      location: params.location,
      createdAt: { gte: params.from, lt: params.to },
    },
    select: { quantity: true, unitCostAtTime: true },
  });
  return movements.reduce((sum, m) => sum + Math.abs(m.quantity) * m.unitCostAtTime, 0);
}

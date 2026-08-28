import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { stockIn, transferToKitchen } from "../src/lib/stock";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Spin n Spice demo data...");

  const staff = [
    { name: "Sam Storekeeper", role: "STOREKEEPER", pin: "1111" },
    { name: "Wendy Waiter", role: "WAITER", pin: "2222" },
    { name: "Cara Cashier", role: "CASHIER", pin: "3333" },
    { name: "Chef Charlie", role: "CHEF", pin: "4444" },
    { name: "Morgan Manager", role: "MANAGER", pin: "5555" },
  ];

  const users: Record<string, { id: string }> = {};
  for (const s of staff) {
    const pinHash = await bcrypt.hash(s.pin, 10);
    const user = await prisma.user.upsert({
      where: { id: s.name.replace(/\s+/g, "-").toLowerCase() },
      update: {},
      create: {
        id: s.name.replace(/\s+/g, "-").toLowerCase(),
        name: s.name,
        role: s.role,
        pinHash,
      },
    });
    users[s.role] = user;
  }
  console.log("Users:", staff.map((s) => `${s.name} (${s.role}) PIN ${s.pin}`).join(", "));

  const ingredientDefs = [
    { id: "ing-chicken", name: "Chicken Breast", category: "MEAT", purchaseUnit: "KG", baseUnit: "GRAM", factor: 1000, cost: 800 },
    { id: "ing-bun", name: "Burger Bun", category: "DRY_GOODS", purchaseUnit: "Pack (12)", baseUnit: "EACH", factor: 12, cost: 360 },
    { id: "ing-sauce", name: "Spicy Sauce", category: "DRY_GOODS", purchaseUnit: "Bottle (2L)", baseUnit: "ML", factor: 2000, cost: 900 },
    { id: "ing-lettuce", name: "Lettuce", category: "VEGETABLES", purchaseUnit: "KG", baseUnit: "GRAM", factor: 1000, cost: 150 },
    { id: "ing-potato", name: "Potato (Fries Cut)", category: "VEGETABLES", purchaseUnit: "Bag (2.5KG)", baseUnit: "GRAM", factor: 2500, cost: 500 },
    { id: "ing-cola", name: "Cola Syrup", category: "BEVERAGES", purchaseUnit: "Box (5L)", baseUnit: "ML", factor: 5000, cost: 2500 },
  ] as const;

  for (const i of ingredientDefs) {
    await prisma.ingredient.upsert({
      where: { id: i.id },
      update: {},
      create: {
        id: i.id,
        name: i.name,
        category: i.category,
        purchaseUnit: i.purchaseUnit,
        baseUnit: i.baseUnit,
        defaultConversionFactor: i.factor,
        reorderLevel: i.factor * 0.5,
      },
    });
  }

  // Only stock-in if there's no existing movement history (keep seed idempotent-ish).
  const movementCount = await prisma.stockMovement.count();
  if (movementCount === 0) {
    const storekeeper = users["STOREKEEPER"];
    const chef = users["CHEF"];

    for (const i of ingredientDefs) {
      await stockIn(prisma, {
        ingredientId: i.id,
        purchaseUnitQty: 10,
        conversionFactorUsed: i.factor,
        costPerPurchaseUnit: i.cost,
        performedById: storekeeper.id,
        note: "Initial seed purchase",
      });
      // Move a third of what was just bought into the kitchen buffer.
      await transferToKitchen(prisma, {
        ingredientId: i.id,
        quantity: i.factor * 10 * 0.3,
        performedById: storekeeper.id,
        approvedById: chef.id,
      });
    }
    console.log("Seeded stock-in + kitchen transfers for all ingredients.");
  }

  const menuDefs = [
    {
      id: "menu-zinger",
      name: "Zinger Burger",
      category: "Burgers",
      price: 650,
      recipe: [
        { ingredientId: "ing-chicken", quantity: 150 },
        { ingredientId: "ing-bun", quantity: 1 },
        { ingredientId: "ing-sauce", quantity: 20 },
        { ingredientId: "ing-lettuce", quantity: 15 },
      ],
    },
    {
      id: "menu-fries",
      name: "Regular Fries",
      category: "Fries",
      price: 250,
      recipe: [{ ingredientId: "ing-potato", quantity: 180 }],
    },
    {
      id: "menu-cola",
      name: "Cola",
      category: "Beverages",
      price: 150,
      recipe: [{ ingredientId: "ing-cola", quantity: 60 }],
    },
  ];

  for (const m of menuDefs) {
    const existing = await prisma.menuItem.findUnique({ where: { id: m.id } });
    if (existing?.currentRecipeId) continue;

    const menuItem = await prisma.menuItem.upsert({
      where: { id: m.id },
      update: { name: m.name, category: m.category, price: m.price },
      create: { id: m.id, name: m.name, category: m.category, price: m.price },
    });

    const recipe = await prisma.recipe.create({
      data: {
        menuItemId: menuItem.id,
        version: 1,
        ingredients: { create: m.recipe },
      },
    });

    await prisma.menuItem.update({
      where: { id: menuItem.id },
      data: { currentRecipeId: recipe.id },
    });
  }
  console.log("Seeded menu items + recipes.");

  const tables = ["T1", "T2", "T3", "T4", "T5", "T6"];
  for (const label of tables) {
    await prisma.diningTable.upsert({
      where: { label },
      update: {},
      create: { label, seats: 4 },
    });
  }
  console.log("Seeded dining tables.");

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

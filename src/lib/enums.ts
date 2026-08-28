// Central source of truth for the string-union "enums" SQLite can't enforce
// at the schema level. Keep Prisma comments in schema.prisma in sync with this.

export const ROLES = ["STOREKEEPER", "WAITER", "CASHIER", "CHEF", "MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export const INGREDIENT_CATEGORIES = ["VEGETABLES", "MEAT", "DRY_GOODS", "BEVERAGES", "OTHER"] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const BASE_UNITS = ["GRAM", "ML", "EACH"] as const;
export type BaseUnit = (typeof BASE_UNITS)[number];

export const STOCK_LOCATIONS = ["MAIN_STORE", "KITCHEN_BUFFER"] as const;
export type StockLocation = (typeof STOCK_LOCATIONS)[number];

export const MOVEMENT_TYPES = ["STOCK_IN", "TRANSFER", "CONSUME", "WASTE", "ADJUSTMENT"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const TABLE_STATUSES = ["VACANT", "SEATED", "ORDERING", "BILL_REQUESTED"] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const ORDER_TYPES = ["DINE_IN", "TAKEAWAY", "WALK_IN"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = ["OPEN", "BILL_REQUESTED", "PAID", "CANCELLED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["CASH", "CARD", "DIGITAL_WALLET"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_ITEM_STATUSES = ["NEW", "IN_PREP", "PREPARED", "SERVED", "CANCELLED"] as const;
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

// Which screens each role may reach. Checked in middleware AND re-checked in
// each server action / route handler — a hidden nav link is not access control.
export const ROLE_HOME: Record<Role, string> = {
  STOREKEEPER: "/inventory",
  WAITER: "/waiter",
  CASHIER: "/pos",
  CHEF: "/kds",
  MANAGER: "/dashboard",
};

export const ROLE_ALLOWED_PATHS: Record<Role, string[]> = {
  STOREKEEPER: ["/inventory"],
  WAITER: ["/waiter"],
  CASHIER: ["/pos"],
  CHEF: ["/kds", "/inventory/issue-approval"],
  MANAGER: ["/dashboard", "/inventory", "/kds", "/waiter", "/pos"],
};

# Spin n Spice

Restaurant operations system: inventory, kitchen display, front-of-house table service, cashier POS, and manager analytics — implemented per the project SRS.

## Stack

- Next.js App Router (TypeScript, Tailwind v4)
- SQLite via Prisma (local-first; portable to Postgres later — see below)
- PIN-based auth: bcrypt-hashed PINs, signed JWT session cookie (`jose`), role-gated routing via `src/proxy.ts`

## Getting started

```bash
npm install
npm run db:migrate   # applies prisma/schema.prisma to prisma/dev.db
npm run db:seed      # demo users, ingredients, recipes, tables
npm run dev
```

Open http://localhost:3000 (falls back to 3001 etc. if busy) and sign in from the login screen.

### Demo accounts (seeded)

| Name | Role | PIN |
|---|---|---|
| Sam Storekeeper | Storekeeper | 1111 |
| Wendy Waiter | Waiter | 2222 |
| Cara Cashier | Cashier | 3333 |
| Chef Charlie | Chef | 4444 |
| Morgan Manager | Manager | 5555 |

## How the modules map to the SRS

- **Inventory** (`/inventory`, Storekeeper/Manager): add ingredients, stock-in purchases (recalculates weighted-average cost), issue stock to the kitchen (requires a chef's PIN to confirm), log waste/spoilage, view the ledger.
- **KDS** (`/kds`, Chef/Manager): live order queue with color-coded timers, Start Prep / Mark Prepared (auto-deducts the kitchen buffer per recipe, snapshots food cost), kitchen stock hub with low-stock warnings, recipe card manager.
- **Waiter** (`/waiter`, Waiter/Manager): table grid → per-table ordering screen, seat/modifier tagging, add/remove items (locked once the kitchen starts prep), request bill, mark served.
- **Cashier POS** (`/pos`, Cashier/Manager): quick-tap walk-in/takeaway orders, pulls up active table orders for checkout, records payment method, generates an 80mm print-ready receipt.
- **Manager Dashboard** (`/dashboard`): live inventory/table/sales snapshot, per-item profit (revenue − recipe food cost), audit trail, End-of-Day closing report (cash/card/wallet totals, stock issued vs. consumed, waste, net profit).

## Data model notes

All stock movement (purchases, kitchen transfers, recipe consumption, waste) is an append-only ledger (`StockMovement`) rather than a single on-hand counter — this is what makes the audit trail, spoilage tracking, and the EOD "issued vs. consumed" report possible. See `src/lib/stock.ts` for the ledger operations and `prisma/schema.prisma` for the full model.

Recipes are versioned: editing a recipe creates a new version rather than mutating history, and each order item snapshots the recipe/food-cost it was prepared under — so past orders' profit figures don't change if a recipe or ingredient cost changes later.

## Known limitations / stubs

- **Thermal printing**: the receipt (`/pos/[orderId]/receipt`) is an 80mm-styled HTML page using the browser print dialog (`window.print()`). Wiring an ESC/POS driver for a specific printer model is not done — say which printer you have and it can be added.
- **Real-time updates**: the KDS and table/POS screens poll (`router.refresh()` every 3-5s) rather than using websockets — simpler and sufficient for a kitchen queue at this scale.
- **Single-terminal auth**: sessions are a 12-hour cookie; there's no lock-screen/idle-timeout yet.
- **Closing a shift is irreversible for that date** — `EodReport` is unique per `businessDate`, and there's no UI to regenerate or undo one. A mid-day mis-click permanently freezes that date's report; double-check the date before closing.
- **`Order.id` is a plain autoincrement**, so numbers aren't reused once an order exists (including ones later deleted in testing). A fresh `db:migrate && db:seed` on a clean database starts at #1; this dev database's counter is already a few orders in from manual verification.

## Moving to Postgres later

Swap `provider = "sqlite"` for `provider = "postgresql"` in `prisma/schema.prisma`, point `DATABASE_URL` at a real database (e.g. via `vercel integration` / Neon on Vercel Marketplace), and run a fresh `prisma migrate dev`. The schema is otherwise portable — no SQLite-specific workarounds beyond int autoincrement on `Order.id`.

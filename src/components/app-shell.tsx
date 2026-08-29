import type { ReactNode } from "react";
import { LayoutDashboard, CreditCard, LayoutGrid, ChefHat, Boxes, LogOut } from "lucide-react";
import { getSession } from "@/lib/auth";
import { logoutAction } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { ROLE_ALLOWED_PATHS, type Role } from "@/lib/enums";
import { SidebarNav } from "./sidebar-nav";
import { LiveClock } from "./live-clock";

const ROLE_LABEL: Record<Role, string> = {
  STOREKEEPER: "Storekeeper",
  WAITER: "Waiter",
  CASHIER: "Cashier",
  CHEF: "Chef",
  MANAGER: "Manager",
};

const NAV_CONFIG = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pos", label: "Point of Sale", icon: CreditCard },
  { href: "/waiter", label: "Table Service", icon: LayoutGrid },
  { href: "/kds", label: "Kitchen Display", icon: ChefHat },
  { href: "/inventory", label: "Inventory", icon: Boxes },
] as const;

export async function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const session = await getSession();
  const allowed = session ? (ROLE_ALLOWED_PATHS[session.role] ?? []) : [];
  const visibleNav = NAV_CONFIG.filter((n) => allowed.includes(n.href));

  let lowStockCount = 0;
  if (visibleNav.some((n) => n.href === "/inventory")) {
    const [ingredients, balanceRows] = await Promise.all([
      prisma.ingredient.findMany({ select: { id: true, reorderLevel: true } }),
      prisma.stockMovement.groupBy({
        by: ["ingredientId"],
        where: { location: "KITCHEN_BUFFER" },
        _sum: { quantity: true },
      }),
    ]);
    const kitchenBalance = new Map(balanceRows.map((r) => [r.ingredientId, r._sum.quantity ?? 0]));
    lowStockCount = ingredients.filter((i) => (kitchenBalance.get(i.id) ?? 0) < i.reorderLevel).length;
  }

  const navItems = visibleNav.map((n) => ({
    href: n.href,
    label: n.label,
    icon: <n.icon className="h-[18px] w-[18px]" />,
    badge: n.href === "/inventory" ? lowStockCount : undefined,
  }));

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-lg font-bold text-accent">
            S
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-wide text-text">SPIN N SPICE</p>
            <p className="text-[11px] uppercase tracking-widest text-faint">Restaurant OS</p>
          </div>
        </div>

        <SidebarNav items={navItems} />

        <div className="border-t border-border p-3">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-danger"
            >
              <LogOut className="h-[18px] w-[18px]" />
              Log out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface/80 px-4 py-3 backdrop-blur sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent lg:hidden">Spin n Spice</p>
            <h1 className="truncate text-lg font-bold text-text">{title}</h1>
            {subtitle && <p className="truncate text-xs text-faint">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden sm:block">
              <LiveClock />
            </div>
            {session && (
              <div className="flex items-center gap-2.5 rounded-full border border-border bg-surface-2 py-1 pr-3 pl-1">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-black">
                  {session.name.charAt(0).toUpperCase()}
                </span>
                <div className="hidden text-left leading-tight sm:block">
                  <p className="text-xs font-semibold text-text">{session.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-faint">
                    {ROLE_LABEL[session.role] ?? session.role}
                  </p>
                </div>
              </div>
            )}
            <form action={logoutAction} className="lg:hidden">
              <button
                type="submit"
                className="rounded-lg border border-border bg-surface-2 p-2 text-muted hover:text-danger"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </header>

        {navItems.length > 0 && (
          <div className="border-b border-border bg-surface px-3 py-2 lg:hidden">
            <SidebarNav items={navItems} orientation="horizontal" />
          </div>
        )}

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

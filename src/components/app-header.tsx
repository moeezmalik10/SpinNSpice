import { getSession } from "@/lib/auth";
import { logoutAction } from "@/app/actions";

const ROLE_LABEL: Record<string, string> = {
  STOREKEEPER: "Storekeeper",
  WAITER: "Waiter",
  CASHIER: "Cashier",
  CHEF: "Chef",
  MANAGER: "Manager",
};

export async function AppHeader({ title }: { title: string }) {
  const session = await getSession();

  return (
    <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 sm:px-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-orange-600">Spin n Spice</p>
        <h1 className="text-lg font-semibold text-neutral-900">{title}</h1>
      </div>
      {session && (
        <div className="flex items-center gap-3">
          <div className="text-right text-sm">
            <p className="font-medium text-neutral-900">{session.name}</p>
            <p className="text-xs text-neutral-500">{ROLE_LABEL[session.role] ?? session.role}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md border border-neutral-200 px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-50"
            >
              Log out
            </button>
          </form>
        </div>
      )}
    </header>
  );
}

import { ChefHat, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PinPad } from "@/components/pin-pad";

export default async function LoginPage() {
  const users = await prisma.user.findMany({
    where: { active: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(60rem 30rem at 50% -10%, var(--color-accent-soft), transparent), radial-gradient(40rem 20rem at 100% 100%, rgba(255,255,255,0.03), transparent)",
        }}
      />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface shadow-lg shadow-black/30">
            <ChefHat className="h-8 w-8 text-accent" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Spin n Spice</h1>
          <p className="mt-1 text-sm text-faint">Restaurant Management System</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-6 shadow-2xl shadow-black/40 sm:p-8">
          <div className="mb-6 text-center">
            <p className="text-sm font-medium text-text">Staff sign-in</p>
            <p className="text-xs text-faint">Select your name, then enter your PIN</p>
          </div>

          {users.length === 0 ? (
            <p className="text-center text-sm text-faint">
              No staff accounts yet. Run the database seed to create demo users.
            </p>
          ) : (
            <PinPad users={users} />
          )}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-faint">
          <ShieldCheck className="h-3.5 w-3.5" />
          PIN-protected · Sessions expire after 12 hours
        </p>
      </div>
    </main>
  );
}

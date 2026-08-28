import { prisma } from "@/lib/prisma";
import { PinPad } from "@/components/pin-pad";

export default async function LoginPage() {
  const users = await prisma.user.findMany({
    where: { active: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-neutral-900">Spin n Spice</h1>
        <p className="text-sm text-neutral-500">Select your name, then enter your PIN</p>
      </div>

      <div className="w-full max-w-md">
        {users.length === 0 ? (
          <p className="text-center text-sm text-neutral-500">
            No staff accounts yet. Run the database seed to create demo users.
          </p>
        ) : (
          <PinPad users={users} />
        )}
      </div>
    </main>
  );
}

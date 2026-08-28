"use server";

import { prisma } from "@/lib/prisma";
import { createSession, verifyPin } from "@/lib/auth";
import { ROLE_HOME, type Role } from "@/lib/enums";

export type LoginResult = { ok: true; redirectTo: string } | { ok: false; error: string };

export async function loginAction(userId: string, pin: string): Promise<LoginResult> {
  if (!/^\d{4,6}$/.test(pin)) {
    return { ok: false, error: "Enter a 4-6 digit PIN." };
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) {
    return { ok: false, error: "Account not found or inactive." };
  }

  const valid = await verifyPin(pin, user.pinHash);
  if (!valid) {
    return { ok: false, error: "Incorrect PIN." };
  }

  await createSession({ userId: user.id, name: user.name, role: user.role as Role });
  return { ok: true, redirectTo: ROLE_HOME[user.role as Role] ?? "/login" };
}

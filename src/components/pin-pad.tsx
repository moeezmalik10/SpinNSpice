"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Delete } from "lucide-react";
import { loginAction } from "@/app/login/actions";
import { badgeClass, type BadgeTone } from "@/lib/ui";

const ROLE_LABEL: Record<string, string> = {
  STOREKEEPER: "Storekeeper",
  WAITER: "Waiter",
  CASHIER: "Cashier",
  CHEF: "Chef",
  MANAGER: "Manager",
};

const ROLE_TONE: Record<string, BadgeTone> = {
  STOREKEEPER: "purple",
  WAITER: "success",
  CASHIER: "info",
  CHEF: "warning",
  MANAGER: "accent",
};

type StaffUser = { id: string; name: string; role: string };

export function PinPad({ users }: { users: StaffUser[] }) {
  const [selected, setSelected] = useState<StaffUser | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function press(digit: string) {
    setError(null);
    if (pin.length >= 6) return;
    setPin((p) => p + digit);
  }

  function backspace() {
    setError(null);
    setPin((p) => p.slice(0, -1));
  }

  function submit() {
    if (!selected || pin.length < 4) return;
    startTransition(async () => {
      const result = await loginAction(selected.id, pin);
      if (!result.ok) {
        setError(result.error);
        setPin("");
        return;
      }
      router.push(result.redirectTo);
      router.refresh();
    });
  }

  if (!selected) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {users.map((u) => (
          <button
            key={u.id}
            onClick={() => {
              setSelected(u);
              setPin("");
              setError(null);
            }}
            className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-2 p-4 transition hover:border-accent/50 hover:bg-elevated"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-lg font-semibold text-accent">
              {u.name.charAt(0).toUpperCase()}
            </span>
            <span className="text-sm font-medium text-text">{u.name}</span>
            <span className={badgeClass(ROLE_TONE[u.role] ?? "neutral")}>{ROLE_LABEL[u.role] ?? u.role}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xs">
      <button onClick={() => setSelected(null)} className="mb-4 text-sm text-faint hover:text-text">
        ← Not {selected.name}?
      </button>

      <div className="mb-5 flex flex-col items-center gap-2 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-xl font-semibold text-accent">
          {selected.name.charAt(0).toUpperCase()}
        </span>
        <p className="font-medium text-text">{selected.name}</p>
        <span className={badgeClass(ROLE_TONE[selected.role] ?? "neutral")}>
          {ROLE_LABEL[selected.role] ?? selected.role}
        </span>
      </div>

      <div className="mb-5 flex justify-center gap-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border-2 transition-colors ${
              i < pin.length ? "border-accent bg-accent" : "border-border-strong bg-transparent"
            }`}
          />
        ))}
      </div>

      {error && (
        <p className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-center text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            className="rounded-xl border border-border bg-surface-2 py-4 text-lg font-medium text-text transition hover:bg-elevated active:bg-border"
          >
            {d}
          </button>
        ))}
        <button
          onClick={backspace}
          className="flex items-center justify-center rounded-xl border border-border bg-surface-2 py-4 text-muted transition hover:bg-elevated"
          aria-label="Backspace"
        >
          <Delete className="h-5 w-5" />
        </button>
        <button
          onClick={() => press("0")}
          className="rounded-xl border border-border bg-surface-2 py-4 text-lg font-medium text-text transition hover:bg-elevated active:bg-border"
        >
          0
        </button>
        <button
          onClick={submit}
          disabled={pin.length < 4 || pending}
          className="rounded-xl bg-accent py-4 text-sm font-semibold text-black transition hover:bg-accent-hover disabled:opacity-40"
        >
          {pending ? "…" : "Go"}
        </button>
      </div>
    </div>
  );
}

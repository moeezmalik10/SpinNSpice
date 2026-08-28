"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loginAction } from "@/app/login/actions";

const ROLE_LABEL: Record<string, string> = {
  STOREKEEPER: "Storekeeper",
  WAITER: "Waiter",
  CASHIER: "Cashier",
  CHEF: "Chef",
  MANAGER: "Manager",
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
            className="flex flex-col items-center gap-1 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-orange-400 hover:shadow-md"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-lg font-semibold text-orange-700">
              {u.name.charAt(0).toUpperCase()}
            </span>
            <span className="font-medium text-neutral-900">{u.name}</span>
            <span className="text-xs uppercase tracking-wide text-neutral-500">
              {ROLE_LABEL[u.role] ?? u.role}
            </span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xs">
      <button
        onClick={() => setSelected(null)}
        className="mb-4 text-sm text-neutral-500 hover:text-neutral-800"
      >
        ← Not {selected.name}?
      </button>

      <div className="mb-4 text-center">
        <p className="font-medium text-neutral-900">{selected.name}</p>
        <p className="text-xs uppercase tracking-wide text-neutral-500">
          {ROLE_LABEL[selected.role] ?? selected.role}
        </p>
      </div>

      <div className="mb-4 flex justify-center gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <span
            key={i}
            className={`h-3 w-3 rounded-full border ${
              i < pin.length ? "border-orange-500 bg-orange-500" : "border-neutral-300"
            }`}
          />
        ))}
      </div>

      {error && <p className="mb-3 text-center text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            className="rounded-lg border border-neutral-200 bg-white py-4 text-lg font-medium text-neutral-900 hover:bg-neutral-50 active:bg-neutral-100"
          >
            {d}
          </button>
        ))}
        <button
          onClick={backspace}
          className="rounded-lg border border-neutral-200 bg-white py-4 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
        >
          ⌫
        </button>
        <button
          onClick={() => press("0")}
          className="rounded-lg border border-neutral-200 bg-white py-4 text-lg font-medium text-neutral-900 hover:bg-neutral-50 active:bg-neutral-100"
        >
          0
        </button>
        <button
          onClick={submit}
          disabled={pin.length < 4 || pending}
          className="rounded-lg bg-orange-600 py-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-40"
        >
          {pending ? "…" : "Go"}
        </button>
      </div>
    </div>
  );
}

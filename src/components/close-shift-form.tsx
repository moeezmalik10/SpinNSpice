"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { closeShiftAction } from "@/app/dashboard/actions";
import { inputClass } from "@/lib/ui";

export function CloseShiftForm({ defaultDate }: { defaultDate: string }) {
  const [date, setDate] = useState(defaultDate);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await closeShiftAction(date);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="flex items-end gap-3">
      <div>
        <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-neutral-500">
          Business date
        </label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
      </div>
      <button
        onClick={submit}
        disabled={pending}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
      >
        {pending ? "Closing…" : "Close shift (generate EOD report)"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

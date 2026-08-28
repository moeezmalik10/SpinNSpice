"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";

export type ActionResult = { ok: true } | { ok: false; error: string };

export function ActionForm({
  action,
  children,
  submitLabel,
  className,
  pendingLabel,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  // Deliberately not using the <form action={...}> prop: React resets ALL
  // form fields after every submission it handles that way, success or
  // failure — so a mistyped PIN would wipe the whole form, not just the PIN.
  // A plain onSubmit + preventDefault gives full control: only reset on ok.
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const result = await action(formData);
        setState(result);
        if (result.ok) formRef.current?.reset();
      } catch (err) {
        // Next.js's redirect()/notFound() work by throwing a tagged error
        // that the framework needs to see propagate — never swallow those.
        const digest = (err as { digest?: string } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_")) throw err;
        setState({ ok: false, error: "Something went wrong. Please try again." });
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={className}>
      {children}
      {state && !state.ok && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="mt-2 text-sm text-emerald-600">Saved.</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-3 w-full rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
      >
        {pending ? (pendingLabel ?? "Saving…") : submitLabel}
      </button>
    </form>
  );
}

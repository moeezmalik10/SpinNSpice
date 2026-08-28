"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";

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
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(
    async (_prev, formData) => {
      try {
        return await action(formData);
      } catch (err) {
        // Next.js's redirect()/notFound() work by throwing a tagged error that
        // the framework needs to see propagate — never swallow those.
        const digest = (err as { digest?: string } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_")) throw err;
        return { ok: false, error: "Something went wrong. Please try again." };
      }
    },
    null
  );

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={className}>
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
